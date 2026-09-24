import type { CalendarEvent } from '../types';
import { PersonDots } from './PersonDots';

function timeLabel(event: CalendarEvent) {
  if (event.allDay) return 'All day';
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(
    new Date(event.startsAt)
  );
}

export function EventRow({ event, onClick }: { event: CalendarEvent; onClick?: () => void }) {
  return (
    <button
      className="event-row pressable"
      type="button"
      onClick={onClick}
      aria-label={`Open ${event.title}`}
    >
      <span className="event-time">{timeLabel(event)}</span>
      <span className="event-main">
        <span className="event-title">{event.title}</span>
        {event.note ? <span className="event-note">{event.note}</span> : null}
      </span>
      <PersonDots people={event.people} />
    </button>
  );
}
