import { useEffect, useState } from 'react';
import { api } from './api';
import { authClient } from './auth';
import { AppShell, type Tab } from './components/AppShell';
import { CasaLogo } from './components/CasaLogo';
import { LoginPage } from './pages/LoginPage';
import { SetupPage } from './pages/SetupPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { HouseholdPlanner } from './components/HouseholdPlanner';
import { CalendarPage } from './pages/CalendarPage';
import { RotaPage } from './pages/RotaPage';
import { PropertyPage } from './pages/PropertyPage';
import { ServicesPage } from './pages/ServicesPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { HouseholdPage } from './pages/HouseholdPage';
import type {
  CalendarEvent,
  CasaSession,
  CasaUiEffect,
  Person,
  HouseholdSearchResult
} from './types';

export default function App() {
  const auth = authClient.useSession();
  const [casa, setCasa] = useState<CasaSession | null>(null);
  const [loadingCasa, setLoadingCasa] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [refreshKey, setRefreshKey] = useState(0);
  const [openedEvent, setOpenedEvent] = useState<CalendarEvent | null>(null);
  const [inviteError, setInviteError] = useState('');
  const [selection, setSelection] = useState<HouseholdSearchResult | null>(null);
  const [recordSelection, setRecordSelection] = useState<HouseholdSearchResult | null>(null);
  const [sessionError, setSessionError] = useState(false);

  const loadCasa = async () => {
    if (!auth.data?.user) return;
    setLoadingCasa(true);
    setSessionError(false);
    try {
      setCasa(await api.session());
    } catch {
      setSessionError(true);
    } finally {
      setLoadingCasa(false);
    }
  };

  useEffect(() => {
    if (auth.data?.user) void loadCasa();
    else setCasa(null);
  }, [auth.data?.user?.id]);

  useEffect(() => {
    if (!casa?.user) return;
    const match = window.location.pathname.match(/^\/invite\/([^/]+)$/);
    if (!match?.[1]) return;
    void api
      .acceptInvite(decodeURIComponent(match[1]))
      .then(async () => {
        window.history.replaceState({}, '', '/');
        await loadCasa();
      })
      .catch((error) =>
        setInviteError(error instanceof Error ? error.message : 'Invitation could not be accepted.')
      );
  }, [casa?.user.id]);

  if (auth.isPending)
    return (
      <div className="splash">
        <CasaLogo />
      </div>
    );
  if (!auth.data?.user) return <LoginPage />;
  if (loadingCasa && !casa)
    return (
      <div className="splash">
        <CasaLogo />
      </div>
    );
  if (sessionError && !casa)
    return (
      <div className="splash">
        <CasaLogo />
        <p role="alert">Could not load your household.</p>
        <button className="small-primary pressable" type="button" onClick={() => void loadCasa()}>
          Try again
        </button>
      </div>
    );
  if (!casa)
    return (
      <div className="splash">
        <CasaLogo />
      </div>
    );
  if (!casa.household)
    return <SetupPage defaultName={auth.data.user.name ?? ''} onCreated={() => void loadCasa()} />;

  const peopleChanged = (people: Person[]) => setCasa({ ...casa, people });
  const changed = () => setRefreshKey((value) => value + 1);
  const navigate = (target: Tab) => {
    setSelection(null);
    setRecordSelection(null);
    setOpenedEvent(null);
    setTab(target);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const openPlannerResult = (result: HouseholdSearchResult) => {
    setSelection(result);
    setRecordSelection(null);
    setTab(
      result.type === 'shopping'
        ? 'shopping'
        : result.type === 'plan'
          ? 'plans'
          : result.type === 'asset'
            ? 'assets'
            : 'tasks'
    );
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const openRecord = (result: HouseholdSearchResult) => {
    setRecordSelection(result);
    setSelection(null);
    setTab(result.type === 'document' ? 'documents' : 'services');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const openEvent = (event: CalendarEvent) => {
    setOpenedEvent(event);
    setTab('calendar');
  };
  const applyCasaEffect = (effect: CasaUiEffect) => {
    navigate(effect.target);
    if (effect.target !== 'calendar' || !effect.eventId) {
      setOpenedEvent(null);
      return;
    }
    void api
      .event(effect.eventId)
      .then(setOpenedEvent)
      .catch(() => setOpenedEvent(null));
  };

  return (
    <>
      {inviteError ? (
        <div className="global-alert" role="alert">
          {inviteError}
        </div>
      ) : null}
      <AppShell tab={tab} onTab={navigate} onCasaChanged={changed} onCasaEffect={applyCasaEffect}>
        {tab === 'home' ? (
          <HomePage
            household={casa.household}
            people={casa.people}
            refreshKey={refreshKey}
            onChanged={changed}
            onOpenEvent={openEvent}
            onNavigate={navigate}
            onPlannerResult={openPlannerResult}
            onRecord={openRecord}
          />
        ) : null}
        {tab === 'library' ? <LibraryPage onNavigate={navigate} /> : null}
        {['tasks', 'shopping', 'plans', 'assets', 'schedule', 'money'].includes(tab) ? (
          <div className="page-content planner-page">
            <HouseholdPlanner
              key={tab}
              panel={
                tab === 'tasks'
                  ? 'today'
                  : tab === 'shopping'
                    ? 'shopping'
                    : tab === 'plans'
                      ? 'plans'
                      : tab === 'assets'
                        ? 'assets'
                        : tab === 'schedule'
                          ? 'schedule'
                          : 'money'
              }
              people={casa.people}
              currentUserId={casa.user.id}
              refreshKey={refreshKey}
              onChanged={changed}
              selection={selection}
            />
          </div>
        ) : null}
        {tab === 'calendar' ? (
          <CalendarPage
            people={casa.people}
            onPeopleChange={peopleChanged}
            refreshKey={refreshKey}
            onChanged={changed}
            initialEvent={openedEvent}
            clearInitialEvent={() => setOpenedEvent(null)}
          />
        ) : null}
        {tab === 'rota' ? (
          <RotaPage
            people={casa.people}
            onPeopleChange={peopleChanged}
            refreshKey={refreshKey}
            onChanged={changed}
          />
        ) : null}
        {tab === 'property' ? (
          <PropertyPage
            refreshKey={refreshKey}
            onChanged={changed}
            timezone={casa.household.timezone}
          />
        ) : null}
        {tab === 'services' ? (
          <ServicesPage
            refreshKey={refreshKey}
            onChanged={changed}
            initialRecordId={recordSelection?.id}
            timezone={casa.household.timezone}
          />
        ) : null}
        {tab === 'documents' ? (
          <DocumentsPage
            people={casa.people}
            refreshKey={refreshKey}
            onChanged={changed}
            initialRecordId={recordSelection?.id}
            timezone={casa.household.timezone}
          />
        ) : null}
        {tab === 'household' ? (
          <HouseholdPage
            household={casa.household}
            people={casa.people}
            onPeopleChange={peopleChanged}
          />
        ) : null}
      </AppShell>
    </>
  );
}
