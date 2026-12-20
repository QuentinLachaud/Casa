import { ChevronRight } from 'lucide-react';
import type { CalendarEvent } from '../types';
import { PersonDots } from './PersonDots';
export function EventRow({
  event,
  onClick,
  showDate = false,
  timezone
}: {
  event: CalendarEvent;
  onClick?: () => void;
  showDate?: boolean;
  timezone?: string;
}) {
  const date = new Date(event.startsAt);
  const time = event.allDay
    ? 'All day'
    : new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: timezone
      }).format(date);
  const day = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    timeZone: timezone
  }).format(date);
  return (
    <button
      className={`event-row pressable ${showDate ? 'event-row-dated' : ''}`}
      type="button"
      onClick={onClick}
      aria-label={`Open ${event.title}`}
    >
      <span className="event-time">
        {showDate ? <strong>{day}</strong> : null}
        <span>{time}</span>
      </span>
      <span className="event-main">
        <span className="event-title">{event.title}</span>
        {event.note ? <span className="event-note">{event.note}</span> : null}
      </span>
      <PersonDots people={event.people} />
      {showDate ? <ChevronRight size={16} aria-hidden="true" /> : null}
    </button>
  );
}
