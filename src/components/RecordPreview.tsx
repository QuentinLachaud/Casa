import type { ReactNode } from 'react';
import { AlertCircle, CalendarDays, Pencil } from 'lucide-react';
import { localDay, shiftDate } from '../../shared/planner';
import { Sheet } from './Sheet';
export function DateStatus({
  date,
  label,
  empty,
  timezone
}: {
  date: string | null;
  label: string;
  empty: string;
  timezone: string;
}) {
  if (!date) return <span>{empty}</span>;
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return <span>Invalid recorded date</span>;
  }
  const today = localDay(timezone);
  const overdue = date < today;
  const soon = !overdue && date <= shiftDate(today, 30);
  const formatted = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC'
  }).format(parsed);
  return (
    <span
      className={'inline-symbol ' + (overdue ? 'semantic-danger' : soon ? 'semantic-warning' : '')}
    >
      {overdue ? (
        <AlertCircle size={14} aria-hidden="true" />
      ) : (
        <CalendarDays size={14} aria-hidden="true" />
      )}
      {overdue ? 'Past date · ' : soon ? 'Due soon · ' : ''}
      {label} {formatted}
    </span>
  );
}
export function RecordPreview({
  title,
  icon,
  details,
  notes,
  children,
  onClose,
  onEdit
}: {
  title: string;
  icon: ReactNode;
  details: Array<[string, ReactNode]>;
  notes: string | null;
  children?: ReactNode;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose} registry protectChanges={false}>
      <div className="record-preview">
        <div className="record-preview-heading">
          <span className="semantic-icon">{icon}</span>
          <button type="button" className="small-primary pressable" onClick={onEdit}>
            <Pencil size={16} aria-hidden="true" /> Edit record
          </button>
        </div>
        <dl className="record-detail-list">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {notes ? (
          <section>
            <h3>Notes</h3>
            <p className="record-notes">{notes}</p>
          </section>
        ) : null}
        {children}
      </div>
    </Sheet>
  );
}
