import { useId, useState, type FormEvent, type PropsWithChildren } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSheetDismiss } from './Sheet';
import type { PlannerTask, PlannerGroup, TaskCreate, GroupCreate } from '../../shared/planner';
import type { Person, HouseholdDocument } from '../types';

function OptionalDetails({
  initiallyOpen,
  children
}: PropsWithChildren<{ initiallyOpen: boolean }>) {
  const [expanded, setExpanded] = useState(initiallyOpen);
  const id = useId();
  return (
    <div className="disclosure">
      <button
        type="button"
        className="disclosure-trigger"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((value) => !value)}
      >
        <span>More details (optional)</span>
        <ChevronDown className="disclosure-chevron" size={16} aria-hidden="true" />
      </button>
      <div id={id} hidden={!expanded}>
        {children}
      </div>
    </div>
  );
}

export function parsePence(value: string): number | null {
  if (!value.trim()) return null;
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) throw new Error('Enter a non-negative amount with up to two decimal places.');
  const pence = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  if (pence > 1000000000) throw new Error('Amount is too large.');
  return pence;
}

export function TaskEditor({
  task,
  kind,
  defaultGroupId,
  people,
  groups,
  busy,
  onSave,
  onCancel
}: {
  task?: PlannerTask;
  kind: TaskCreate['kind'];
  defaultGroupId?: string;
  people: Person[];
  groups: PlannerGroup[];
  busy: boolean;
  onSave: (data: TaskCreate) => Promise<void>;
  onCancel: () => void;
}) {
  const dismiss = useSheetDismiss(onCancel);
  const [title, setTitle] = useState(task?.title ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [assignee, setAssignee] = useState(task?.assigneeId ?? '');
  const [group, setGroup] = useState(task?.groupId ?? defaultGroupId ?? '');
  const [date, setDate] = useState(task?.dueDate ?? '');
  const [repeat, setRepeat] = useState<PlannerTask['repeatRule']>(task?.repeatRule ?? 'none');
  const [quantity, setQuantity] = useState(task?.quantity ?? '');
  const [cost, setCost] = useState(
    task?.costPence == null ? '' : (task.costPence / 100).toFixed(2)
  );
  const [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      if (!title.trim()) throw new Error('Enter a name.');
      if (repeat !== 'none' && !date)
        throw new Error('Choose the first due date for a repeating task.');
      await onSave({
        kind,
        title: title.trim(),
        notes: notes.trim() || null,
        assigneeId: assignee || null,
        groupId: group || null,
        dueDate: date || null,
        repeatRule: kind === 'shopping' ? 'none' : repeat,
        quantity: kind === 'shopping' ? quantity.trim() || null : null,
        costPence: kind === 'maintenance' ? parsePence(cost) : null
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save.');
    }
  };
  return (
    <form className="planner-form registry-form" onSubmit={(event) => void submit(event)}>
      <h3>
        {task
          ? 'Edit item'
          : kind === 'shopping'
            ? 'Add shopping item'
            : kind === 'maintenance'
              ? 'Add maintenance'
              : 'Add task'}
      </h3>
      <label className="field-label">
        Name
        <input
          required
          maxLength={160}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <OptionalDetails initiallyOpen={Boolean(task)}>
        <div className="planner-form-grid">
          <label className="field-label">
            Assigned to
            <select value={assignee} onChange={(event) => setAssignee(event.target.value)}>
              <option value="">Anyone</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.displayName}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Due date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          {kind !== 'shopping' ? (
            <label className="field-label">
              Repeat
              <select
                value={repeat}
                onChange={(event) => setRepeat(event.target.value as PlannerTask['repeatRule'])}
              >
                <option value="none">Never</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </label>
          ) : null}
          {kind === 'shopping' ? (
            <label className="field-label">
              Quantity
              <input
                maxLength={40}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                placeholder="e.g. 2 packs"
              />
            </label>
          ) : null}
          {kind === 'maintenance' ? (
            <label className="field-label">
              Recorded cost (£)
              <input
                inputMode="decimal"
                value={cost}
                onChange={(event) => setCost(event.target.value)}
              />
            </label>
          ) : null}
          <label className="field-label">
            Plan or asset
            <select value={group} onChange={(event) => setGroup(event.target.value)}>
              <option value="">None</option>
              {groups
                .filter((item) => !item.archived || item.id === group)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                    {item.archived ? ' (archived)' : ''}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <label className="field-label">
          Notes
          <textarea
            aria-label="Notes"
            maxLength={2000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
      </OptionalDetails>
      {error ? (
        <p role="alert" className="planner-error">
          {error}
        </p>
      ) : null}
      <div className="planner-actions">
        <button type="button" className="text-button pressable" disabled={busy} onClick={dismiss}>
          Cancel
        </button>
        <button className="small-primary pressable" disabled={busy || !title.trim()} type="submit">
          {busy ? 'Saving…' : 'Save item'}
        </button>
      </div>
    </form>
  );
}

export function GroupEditor({
  group,
  kind,
  documents,
  busy,
  onSave,
  onCancel
}: {
  group?: PlannerGroup;
  kind: GroupCreate['kind'];
  documents: HouseholdDocument[];
  busy: boolean;
  onSave: (value: GroupCreate) => Promise<void>;
  onCancel: () => void;
}) {
  const dismiss = useSheetDismiss(onCancel);
  const [title, setTitle] = useState(group?.title ?? '');
  const [category, setCategory] = useState(group?.category ?? '');
  const [notes, setNotes] = useState(group?.notes ?? '');
  const [target, setTarget] = useState(group?.targetDate ?? '');
  const [purchase, setPurchase] = useState(group?.purchaseDate ?? '');
  const [warranty, setWarranty] = useState(group?.warrantyDate ?? '');
  const [document, setDocument] = useState(group?.documentId ?? '');
  const [error, setError] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await onSave({
        kind,
        title: title.trim(),
        category: category.trim() || null,
        notes: notes.trim() || null,
        targetDate: kind === 'plan' ? target || null : null,
        purchaseDate: kind === 'asset' ? purchase || null : null,
        warrantyDate: kind === 'asset' ? warranty || null : null,
        documentId: document || null
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save.');
    }
  };
  return (
    <form className="planner-form registry-form" onSubmit={(event) => void submit(event)}>
      <h3>{group ? 'Edit record' : kind === 'plan' ? 'New life-event plan' : 'New asset'}</h3>
      <label className="field-label">
        Name
        <input
          required
          maxLength={160}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <OptionalDetails initiallyOpen={Boolean(group)}>
        <label className="field-label">
          Category
          <input
            maxLength={80}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder={kind === 'plan' ? 'e.g. Holiday, moving home' : 'e.g. Appliance, vehicle'}
          />
        </label>
        <div className="planner-form-grid">
          {kind === 'plan' ? (
            <label className="field-label">
              Target date
              <input
                type="date"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
              />
            </label>
          ) : (
            <>
              <label className="field-label">
                Purchased
                <input
                  type="date"
                  value={purchase}
                  onChange={(event) => setPurchase(event.target.value)}
                />
              </label>
              <label className="field-label">
                Warranty expires
                <input
                  type="date"
                  value={warranty}
                  onChange={(event) => setWarranty(event.target.value)}
                />
              </label>
            </>
          )}
          <label className="field-label">
            Related document
            <select value={document} onChange={(event) => setDocument(event.target.value)}>
              <option value="">None</option>
              {document && !documents.some((doc) => doc.id === document) ? (
                <option value={document}>Existing linked document</option>
              ) : null}
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="field-label">
          Notes
          <textarea
            aria-label="Notes"
            maxLength={2000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
      </OptionalDetails>
      {error ? (
        <p className="planner-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="planner-actions">
        <button type="button" className="text-button pressable" disabled={busy} onClick={dismiss}>
          Cancel
        </button>
        <button className="small-primary pressable" disabled={busy || !title.trim()} type="submit">
          {busy ? 'Saving…' : 'Save record'}
        </button>
      </div>
    </form>
  );
}
