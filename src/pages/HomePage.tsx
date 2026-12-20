import { useEffect, useState } from 'react';
import { api } from '../api';
import type { CalendarEvent, Household, HouseholdSearchResult, Person } from '../types';
import { HouseholdPlanner } from '../components/HouseholdPlanner';
import { EventRow } from '../components/EventRow';
import { CasaLogo } from '../components/CasaLogo';
import { HomeAttention, HomeSearch } from '../components/HomeKnowledge';
import type { Tab } from '../components/AppShell';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage({
  household,
  people,
  currentUserId,
  onChanged,
  refreshKey,
  onOpenEvent,
  onNavigate
}: {
  household: Household;
  people: Person[];
  currentUserId: string;
  onChanged: () => void;
  refreshKey: number;
  onOpenEvent: (event: CalendarEvent) => void;
  onNavigate: (target: Tab) => void;
}) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [plannerSelection, setPlannerSelection] = useState<HouseholdSearchResult | null>(null);

  useEffect(() => {
    const from = new Date();
    const to = new Date(from.getTime() + 365 * 24 * 60 * 60 * 1000);
    void api
      .events(from.toISOString(), to.toISOString())
      .then(setEvents)
      .catch(() => setEvents([]));
  }, [refreshKey]);

  return (
    <div className="page-content home-page">
      <header className="home-header">
        <CasaLogo compact />
        <h1>{greeting()}.</h1>
        <p>{household.name}</p>
      </header>

      <section className="planner-search-strip" aria-label="Household search">
        <button
          type="button"
          className="small-primary pressable"
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((value) => !value)}
        >
          {searchOpen ? 'Close search' : 'Find information'}
        </button>
        <span>Search your household records</span>
      </section>
      {searchOpen ? (
        <HomeSearch
          onNavigate={onNavigate}
          onOpenEvent={onOpenEvent}
          onPlannerResult={(result) => {
            setPlannerSelection(result);
            setSearchOpen(false);
          }}
        />
      ) : null}
      <HouseholdPlanner
        people={people}
        currentUserId={currentUserId}
        refreshKey={refreshKey}
        onChanged={onChanged}
        selection={plannerSelection}
      />
      <HomeAttention refreshKey={refreshKey} onNavigate={onNavigate} />
      <section className="section-block" aria-labelledby="upcoming-heading">
        <div className="section-title-row">
          <div>
            <span className="eyebrow">Today & ahead</span>
            <h2 id="upcoming-heading">Upcoming</h2>
          </div>
        </div>
        <div className="event-list">
          {events.length ? (
            events
              .slice(0, 6)
              .map((event) => (
                <EventRow key={event.id} event={event} onClick={() => onOpenEvent(event)} />
              ))
          ) : (
            <p className="quiet-empty">Nothing important is coming up.</p>
          )}
        </div>
      </section>
    </div>
  );
}
