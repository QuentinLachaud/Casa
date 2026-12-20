import { useMemo, useState } from 'react';
import { api } from '../api';
import type { CalendarEvent, Person } from '../types';
import { PersonPicker } from './PersonPicker';
import { Sheet } from './Sheet';

function localInput(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultLocal(date: Date) {
  const next = new Date(date);
  next.setMinutes(Math.ceil(next.getMinutes() / 30) * 30, 0, 0);
  return localInput(next.toISOString());
}

export function EventSheet({
  event,
  initialDate,
  people,
  onPeopleChange,
  onClose,
  onSaved,
  onDeleted
}: {
  event?: CalendarEvent | null;
  initialDate: Date;
  people: Person[];
  onPeopleChange: (people: Person[]) => void;
  onClose: () => void;
  onSaved: (event: CalendarEvent) => void;
  onDeleted: (event: CalendarEvent) => void;
}) {
  const [title, setTitle] = useState(event?.title ?? '');
  const initialStart = useMemo(
    () => (event ? localInput(event.startsAt) : defaultLocal(initialDate)),
    [event, initialDate]
  );
  const [startsAt, setStartsAt] = useState(initialStart);
  const [endsAt, setEndsAt] = useState(event ? localInput(event.endsAt) : '');
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [note, setNote] = useState(event?.note ?? '');
  const [personIds, setPersonIds] = useState(event?.people.map((person) => person.id) ?? []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!title.trim()) return;
    setBusy(true);
    setError('');
    try {
      const body = {
        title: title.trim(),
        startsAt: new Date(startsAt).toISOString(),
        ...(endsAt ? { endsAt: new Date(endsAt).toISOString() } : {}),
        allDay,
        note: note.trim() || null,
        personIds
      };
      const saved = event ? await api.updateEvent(event.id, body) : await api.createEvent(body);
      onSaved(saved);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save event.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!event) return;
    setBusy(true);
    try {
      const deleted = await api.deleteEvent(event.id);
      onDeleted(deleted);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete event.');
      setBusy(false);
    }
  };

  return (
    <Sheet title={event ? 'Event' : 'New event'} onClose={onClose} busy={busy}>
      <div className="form-stack">
        <label>
          <span className="field-label">Title</span>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What is happening?"
          />
        </label>
        <div className="form-two">
          <label>
            <span className="field-label">Starts</span>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
          </label>
          <label>
            <span className="field-label">Ends</span>
            <input
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
          </label>
        </div>
        <label className="toggle-row">
          <span>All day</span>
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
        </label>
        <PersonPicker
          people={people}
          selected={personIds}
          onChange={setPersonIds}
          onPersonCreated={(person) => onPeopleChange([...people, person])}
        />
        <label>
          <span className="field-label">Note</span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional"
          />
        </label>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="sheet-actions">
          {event ? (
            <button
              className="danger-button pressable"
              type="button"
              disabled={busy}
              onClick={() => void remove()}
            >
              Delete
            </button>
          ) : (
            <span />
          )}
          <button
            className="primary-button pressable"
            type="button"
            disabled={busy || !title.trim()}
            onClick={() => void save()}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
