import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Clock, AlertCircle } from 'lucide-react';
import { Sheet } from './Sheet';
import { api } from '../api';
import { shiftDate } from '../../shared/planner';
import type { PlannerSchedule, RotaExceptionInput } from '../../shared/planner';
import type { Person } from '../types';

type Row = PlannerSchedule['rows'][number];
function time(minute: number) {
  return (
    String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  );
}
export function ScheduleRows({ rows, compact = false }: { rows: Row[]; compact?: boolean }) {
  return (
    <div className="planner-list">
      {rows.length ? (
        rows.slice(0, compact ? 3 : undefined).map((row) => (
          <div key={row.rotaItemId + row.occurrenceDate} className="planner-row">
            <div className="planner-row-main">
              <strong>{row.title}</strong>
              <span className="planner-detail">
                {time(row.startMinute)}–{time(row.endMinute)} ·{' '}
                {row.mode === 'skip'
                  ? 'Skipped'
                  : row.people.map((person) => person.displayName).join(', ') || 'Unassigned'}
                {row.mode === 'handover' ? ' · Handover' : ''}
              </span>
              {row.conflicts.length ? (
                <span className="planner-warning">
                  <AlertCircle size={15} aria-hidden="true" /> Potential overlap:{' '}
                  {row.conflicts.join(', ')}
                </span>
              ) : null}
              {row.note ? <span className="planner-detail">{row.note}</span> : null}
            </div>
          </div>
        ))
      ) : (
        <p className="planner-empty">No rota responsibilities scheduled for this day.</p>
      )}
    </div>
  );
}
export function PlannerSchedulePanel({
  today,
  people,
  refreshKey,
  onChanged,
  compact = false
}: {
  today: string;
  people: Person[];
  refreshKey: number;
  onChanged: () => void;
  compact?: boolean;
}) {
  const [selected, setSelected] = useState('');
  const date = selected || today;
  const [data, setData] = useState<PlannerSchedule | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<Row | null>(null);
  const [mode, setMode] = useState<RotaExceptionInput['mode']>('skip');
  const [person, setPerson] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    void api
      .plannerSchedule(compact ? today : date)
      .then((value) => {
        if (active) setData(value);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Schedule unavailable.');
      });
    return () => {
      active = false;
    };
  }, [date, today, refreshKey, reload, compact]);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing || pending) return;
    setPending(true);
    setError('');
    try {
      await api.setRotaException({
        rotaItemId: editing.rotaItemId,
        date: editing.occurrenceDate,
        mode,
        personId: mode === 'handover' ? person || null : null,
        note: mode === 'reset' ? null : note || null,
        revision: editing.revision
      });
      setEditing(null);
      setReload((value) => value + 1);
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not change the schedule.');
    } finally {
      setPending(false);
    }
  };
  return (
    <section
      className="planner-subsection"
      aria-label={compact ? "Today's rota" : 'Dated rota schedule'}
    >
      {!compact ? (
        <h2 className="icon-heading">
          <Clock size={19} aria-hidden="true" /> Dated responsibilities
        </h2>
      ) : null}
      {!compact ? (
        <div className="planner-toolbar">
          <button
            className="text-button pressable"
            type="button"
            disabled={pending || Boolean(editing)}
            onClick={() => setSelected(shiftDate(date, -1))}
          >
            <ChevronLeft size={18} aria-hidden="true" /> Previous day
          </button>
          <label className="field-label">
            Date
            <input
              type="date"
              min="1900-01-02"
              max="9999-12-30"
              value={date}
              disabled={pending || Boolean(editing)}
              onChange={(event) => setSelected(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="text-button pressable"
            disabled={pending || Boolean(editing)}
            onClick={() => setSelected(shiftDate(date, 1))}
          >
            Next day <ChevronRight size={18} aria-hidden="true" />
          </button>
          <button
            className="text-button pressable"
            type="button"
            disabled={pending || Boolean(editing)}
            onClick={() => setSelected('')}
          >
            Today
          </button>
        </div>
      ) : null}
      {error ? (
        <p className="planner-error" role="alert">
          {error}{' '}
          <button
            type="button"
            className="text-button pressable"
            disabled={pending}
            onClick={() => setReload((value) => value + 1)}
          >
            Retry schedule
          </button>
        </p>
      ) : null}
      {!data && !error ? (
        <p role="status" className="planner-empty">
          Loading rota…
        </p>
      ) : null}
      {data && compact ? <ScheduleRows rows={data.rows} compact /> : null}
      {data && !compact ? (
        <>
          <p className="planner-detail">
            Changes here apply to one dated occurrence only. Use Weekly rota to change the recurring
            pattern. Calendar events are separate.
          </p>
          <div className="planner-list">
            {data.rows.map((row) => (
              <div key={row.rotaItemId + row.occurrenceDate} className="planner-row">
                <div className="planner-row-main">
                  <strong>{row.title}</strong>
                  <span className="planner-detail">
                    {time(row.startMinute)}–{time(row.endMinute)} ·{' '}
                    {row.mode === 'skip'
                      ? 'Skipped'
                      : row.people.map((member) => member.displayName).join(', ') || 'Unassigned'}
                    {row.occurrenceDate !== date ? ' · From previous day' : ''}
                  </span>
                  {row.mode === 'handover' ? (
                    <span className="planner-detail">Handover</span>
                  ) : null}
                  {row.note ? <span className="planner-detail">{row.note}</span> : null}
                  {row.conflicts.length ? (
                    <span className="planner-warning">
                      <AlertCircle size={15} aria-hidden="true" /> Potential overlap:{' '}
                      {row.conflicts.join(', ')}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="text-button pressable"
                  disabled={pending || Boolean(editing)}
                  onClick={() => {
                    setEditing(row);
                    setMode(row.mode === 'normal' ? 'skip' : row.mode);
                    setPerson(row.mode === 'handover' ? (row.people[0]?.id ?? '') : '');
                    setNote(row.note ?? '');
                  }}
                >
                  Change occurrence
                </button>
              </div>
            ))}
          </div>
          {!data.rows.length ? (
            <p className="planner-empty">
              No responsibilities on this date. Set the weekly pattern in Rota.
            </p>
          ) : null}
        </>
      ) : null}
      {editing && !compact ? (
        <Sheet
          title={'Change ' + editing.title}
          busy={pending}
          onClose={() => setEditing(null)}
          registry
        >
          <form className="planner-form registry-form" onSubmit={(event) => void save(event)}>
            <h4>
              {editing.title} · {editing.occurrenceDate}
            </h4>
            <label className="field-label">
              Change
              <select
                value={mode}
                onChange={(event) => setMode(event.target.value as RotaExceptionInput['mode'])}
              >
                <option value="skip">Skip this occurrence</option>
                <option value="handover">Hand over to someone</option>
                <option value="reset">Restore weekly rota</option>
              </select>
            </label>
            {mode === 'handover' ? (
              <label className="field-label">
                Who takes over?
                <select required value={person} onChange={(event) => setPerson(event.target.value)}>
                  <option value="">Choose a person</option>
                  {people.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.displayName}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {mode !== 'reset' ? (
              <label className="field-label">
                Handover note
                <textarea
                  maxLength={2000}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
            ) : null}
            {error ? (
              <p role="alert" className="planner-error">
                {error}
              </p>
            ) : null}
            <div className="planner-actions">
              <button
                type="button"
                className="text-button pressable"
                disabled={pending}
                data-sheet-dismiss
              >
                Cancel
              </button>
              <button
                type="submit"
                className="small-primary pressable"
                disabled={pending || (mode === 'handover' && !person)}
              >
                {pending ? 'Saving…' : 'Save occurrence'}
              </button>
            </div>
          </form>
        </Sheet>
      ) : null}
    </section>
  );
}
