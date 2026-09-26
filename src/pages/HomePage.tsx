import { useEffect, useState } from 'react';
import { api } from '../api';
import type { CalendarEvent, Household } from '../types';
import { EventRow } from '../components/EventRow';
import { CasaLogo } from '../components/CasaLogo';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage({
  household,
  refreshKey,
  onOpenEvent
}: {
  household: Household;
  refreshKey: number;
  onOpenEvent: (event: CalendarEvent) => void;
}) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);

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
