import { ChevronLeft, ChevronRight, Plus, Settings2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import type { CalendarEvent, Person } from '../types';
import { EventRow } from '../components/EventRow';
import { EventSheet } from '../components/EventSheet';
import { GoogleCalendarPanel } from '../components/GoogleCalendarPanel';
import { Sheet } from '../components/Sheet';

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}
function endOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 1);
}
function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
function sameDay(a: Date, b: Date) {
  return dayKey(a) === dayKey(b);
}

export function CalendarPage({
  people,
  onPeopleChange,
  refreshKey,
  onChanged,
  initialEvent,
  clearInitialEvent
}: {
  people: Person[];
  onPeopleChange: (people: Person[]) => void;
  refreshKey: number;
  onChanged: () => void;
  initialEvent?: CalendarEvent | null;
  clearInitialEvent: () => void;
}) {
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [selected, setSelected] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [sheet, setSheet] = useState<{ event?: CalendarEvent | null } | null>(null);
  const [calendarSettingsOpen, setCalendarSettingsOpen] = useState(false);
  const [undo, setUndo] = useState<CalendarEvent | null>(null);

  useEffect(() => {
    if (initialEvent) setSheet({ event: initialEvent });
  }, [initialEvent]);

  const load = () => {
    const from = startOfMonth(month);
    from.setDate(from.getDate() - 7);
    const to = endOfMonth(month);
    to.setDate(to.getDate() + 7);
    void Promise.all([
      api.events(from.toISOString(), to.toISOString()),
      api.googleEvents(from.toISOString(), to.toISOString()).catch(() => [])
    ])
      .then(([local, google]) => setEvents([...local, ...google]))
      .catch(() => setEvents([]));
  };
  useEffect(load, [month, refreshKey]);

  const days = useMemo(() => {
    const first = startOfMonth(month);
    const firstMondayOffset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - firstMondayOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);

  const selectedEvents = events.filter((event) => sameDay(new Date(event.startsAt), selected));
  const saveChanged = () => {
    load();
    onChanged();
  };
  const undoDelete = async () => {
    if (!undo) return;
    await api.createEvent({
      title: undo.title,
      startsAt: undo.startsAt,
      endsAt: undo.endsAt,
      allDay: undo.allDay,
      note: undo.note,
      personIds: undo.people.map((person) => person.id)
    });
    setUndo(null);
    saveChanged();
  };

  return (
    <div className="page-content calendar-page">
      <header className="page-header calendar-heading">
        <div>
          <span className="eyebrow">Calendar</span>
          <h1>
            {new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(month)}
          </h1>
        </div>
        <div className="calendar-header-actions">
          <button
            className="icon-button small pressable calendar-settings-button"
            type="button"
            onClick={() => setCalendarSettingsOpen(true)}
            aria-label="Calendar settings"
          >
            <Settings2 size={18} />
          </button>
          <button
            className="round-primary pressable"
            type="button"
            onClick={() => setSheet({})}
            aria-label="Add event"
          >
            <Plus size={22} />
          </button>
        </div>
      </header>
      <div className="calendar-layout">
        <section className="month-panel" aria-label="Month calendar">
          <div className="month-controls">
            <button
              className="icon-button pressable"
              type="button"
              aria-label="Previous month"
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              className="text-button pressable"
              type="button"
              onClick={() => {
                const now = new Date();
                setMonth(startOfMonth(now));
                setSelected(now);
              }}
            >
              Today
            </button>
            <button
              className="icon-button pressable"
              type="button"
              aria-label="Next month"
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            >
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="weekday-row" aria-hidden="true">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
              <span key={`${day}-${index}`}>{day}</span>
            ))}
          </div>
          <div className="month-grid">
            {days.map((date) => {
              const dayEvents = events.filter((event) => sameDay(new Date(event.startsAt), date));
              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  className={`day-cell pressable ${date.getMonth() !== month.getMonth() ? 'outside' : ''} ${sameDay(date, selected) ? 'selected' : ''} ${sameDay(date, new Date()) ? 'today' : ''}`}
                  onClick={() => setSelected(date)}
                  aria-label={new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(
                    date
                  )}
                  aria-pressed={sameDay(date, selected)}
                >
                  <span>{date.getDate()}</span>
                  <span className="mini-dots" aria-hidden="true">
                    {dayEvents.slice(0, 3).map((event) => (
                      <i
                        key={event.id}
                        style={{ backgroundColor: event.people[0]?.color ?? '#7A8FA6' }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <section className="day-agenda" aria-labelledby="selected-day-heading">
          <h2 id="selected-day-heading">
            {new Intl.DateTimeFormat(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric'
            }).format(selected)}
          </h2>
          <div className="event-list">
            {selectedEvents.length ? (
              selectedEvents.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  onClick={() => (event.readOnly ? undefined : setSheet({ event }))}
                />
              ))
            ) : (
              <p className="quiet-empty">Nothing planned.</p>
            )}
          </div>
        </section>
      </div>
      {calendarSettingsOpen ? (
        <Sheet title="Calendar settings" onClose={() => setCalendarSettingsOpen(false)}>
          <div className="calendar-settings-content">
            <GoogleCalendarPanel onChanged={onChanged} />
          </div>
        </Sheet>
      ) : null}
      {sheet ? (
        <EventSheet
          event={sheet.event}
          initialDate={selected}
          people={people}
          onPeopleChange={onPeopleChange}
          onClose={() => {
            setSheet(null);
            clearInitialEvent();
          }}
          onSaved={saveChanged}
          onDeleted={(event) => {
            setUndo(event);
            saveChanged();
          }}
        />
      ) : null}
      {undo ? (
        <div className="toast" role="status">
          <span>Deleted {undo.title}</span>
          <button className="text-button pressable" type="button" onClick={() => void undoDelete()}>
            Undo
          </button>
        </div>
      ) : null}
    </div>
  );
}
