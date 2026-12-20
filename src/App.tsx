import { useEffect, useState } from 'react';
import { api } from './api';
import { authClient } from './auth';
import { AppShell, type Tab } from './components/AppShell';
import { CasaLogo } from './components/CasaLogo';
import { LoginPage } from './pages/LoginPage';
import { SetupPage } from './pages/SetupPage';
import { HomePage } from './pages/HomePage';
import { CalendarPage } from './pages/CalendarPage';
import { RotaPage } from './pages/RotaPage';
import { PropertyPage } from './pages/PropertyPage';
import { ServicesPage } from './pages/ServicesPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { HouseholdPage } from './pages/HouseholdPage';
import type { CalendarEvent, CasaSession, CasaUiEffect, Person } from './types';

export default function App() {
  const auth = authClient.useSession();
  const [casa, setCasa] = useState<CasaSession | null>(null);
  const [loadingCasa, setLoadingCasa] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [refreshKey, setRefreshKey] = useState(0);
  const [openedEvent, setOpenedEvent] = useState<CalendarEvent | null>(null);
  const [inviteError, setInviteError] = useState('');

  const loadCasa = async () => {
    if (!auth.data?.user) return;
    setLoadingCasa(true);
    try {
      setCasa(await api.session());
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
  const openEvent = (event: CalendarEvent) => {
    setOpenedEvent(event);
    setTab('calendar');
  };
  const applyCasaEffect = (effect: CasaUiEffect) => {
    setTab(effect.target);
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
      <AppShell tab={tab} onTab={setTab} onCasaChanged={changed} onCasaEffect={applyCasaEffect}>
        {tab === 'home' ? (
          <HomePage
            household={casa.household}
            people={casa.people}
            currentUserId={casa.user.id}
            refreshKey={refreshKey}
            onChanged={changed}
            onOpenEvent={openEvent}
            onNavigate={setTab}
          />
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
        {tab === 'property' ? <PropertyPage refreshKey={refreshKey} onChanged={changed} /> : null}
        {tab === 'services' ? <ServicesPage refreshKey={refreshKey} onChanged={changed} /> : null}
        {tab === 'documents' ? (
          <DocumentsPage people={casa.people} refreshKey={refreshKey} onChanged={changed} />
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
