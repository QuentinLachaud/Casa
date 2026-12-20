import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Plus, RefreshCw } from 'lucide-react';
import { api } from '../api';
import type {
  PlannerSnapshot,
  PlannerTask,
  PlannerGroup,
  TaskCreate,
  TaskState,
  GroupCreate
} from '../../shared/planner';
import { shiftDate } from '../../shared/planner';
import type { Person, HouseholdSearchResult, HouseholdDocument } from '../types';
import { TaskEditor, GroupEditor } from './PlannerEditors';
import { PlannerSchedulePanel } from './PlannerSchedule';
import { PlannerMoney, pounds } from './PlannerMoney';

const panels = [
  { id: 'today', label: 'Today' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'plans', label: 'Plans' },
  { id: 'assets', label: 'Assets' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'money', label: 'Money' }
] as const;
type Panel = (typeof panels)[number]['id'];
type Filter = 'open' | 'due' | 'done' | 'archived';
type TaskForm = { kind: TaskCreate['kind']; task?: PlannerTask; groupId?: string };
type GroupForm = { kind: GroupCreate['kind']; group?: PlannerGroup };
const message = (reason: unknown) =>
  reason instanceof Error ? reason.message : 'Casa could not complete that request. Try again.';
const isDue = (task: PlannerTask, today: string) => task.dueDate !== null && task.dueDate <= today;
const isOpen = (task: PlannerTask) => !task.archived && task.status === 'open';

export function HouseholdPlanner({
  people,
  currentUserId,
  refreshKey,
  onChanged,
  selection
}: {
  people: Person[];
  currentUserId: string;
  refreshKey: number;
  onChanged: () => void;
  selection: HouseholdSearchResult | null;
}) {
  const [panel, setPanel] = useState<Panel>('today');
  const [data, setData] = useState<PlannerSnapshot | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [quick, setQuick] = useState('');
  const [filter, setFilter] = useState<Filter>('open');
  const [mine, setMine] = useState(false);
  const [query, setQuery] = useState('');
  const [showArchivedGroups, setShowArchivedGroups] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [taskForm, setTaskForm] = useState<TaskForm | null>(null);
  const [groupForm, setGroupForm] = useState<GroupForm | null>(null);
  const [documents, setDocuments] = useState<HouseholdDocument[]>([]);
  const [documentError, setDocumentError] = useState(false);
  const handled = useRef<HouseholdSearchResult | null>(null);
  const container = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void api
      .planner()
      .then((value) => {
        if (active) {
          setData(value);
          setError('');
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(message(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey, reload]);
  useEffect(() => {
    const refresh = () => setReload((value) => value + 1);
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  useEffect(() => {
    if (panel !== 'plans' && panel !== 'assets') return;
    let active = true;
    setDocumentError(false);
    void api
      .home()
      .then((value) => {
        if (active) setDocuments(value.documents);
      })
      .catch(() => {
        if (active) setDocumentError(true);
      });
    return () => {
      active = false;
    };
  }, [panel, refreshKey, reload]);
  useEffect(() => {
    if (!selection || selection === handled.current || !data || taskForm || groupForm) return;
    handled.current = selection;
    const task = data.tasks.find((item) => item.id === selection.id);
    const group = data.groups.find((item) => item.id === selection.id);
    setMine(false);
    setQuery('');
    if (task) {
      setPanel(task.kind === 'shopping' ? 'shopping' : 'today');
      setFilter(task.archived ? 'archived' : task.status === 'done' ? 'done' : 'open');
      if (!task.archived) setTaskForm({ kind: task.kind, task });
    } else if (group) {
      setPanel(group.kind === 'plan' ? 'plans' : 'assets');
      setShowArchivedGroups(group.archived);
      setOpenGroup(group.id);
    } else {
      setPanel(
        selection.type === 'shopping'
          ? 'shopping'
          : selection.type === 'plan'
            ? 'plans'
            : selection.type === 'asset'
              ? 'assets'
              : 'today'
      );
      setError('The matching record is outside the current list. Refresh or search again.');
    }
    container.current?.scrollIntoView({ block: 'start' });
  }, [selection, data, taskForm, groupForm]);

  const mutate = async (action: () => Promise<unknown>) => {
    if (lock.current) throw new Error('Another change is being saved.');
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
      onChanged();
    } catch (reason) {
      setError(message(reason));
      throw reason;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const storeTask = (value: PlannerTask) =>
    setData((current) =>
      current
        ? { ...current, tasks: [value, ...current.tasks.filter((item) => item.id !== value.id)] }
        : current
    );
  const storeGroup = (value: PlannerGroup) =>
    setData((current) =>
      current
        ? { ...current, groups: [value, ...current.groups.filter((item) => item.id !== value.id)] }
        : current
    );
  const quickAdd = async (event: FormEvent) => {
    event.preventDefault();
    if (!quick.trim() || busy || !data) return;
    try {
      await mutate(async () => {
        storeTask(
          await api.createTask({
            kind: panel === 'shopping' ? 'shopping' : 'task',
            title: quick.trim()
          })
        );
        setQuick('');
        setFilter('open');
        setQuery('');
        setMine(false);
      });
    } catch {
      /* displayed, input retained */
    }
  };
  const saveTask = async (value: TaskCreate) => {
    const previous = taskForm?.task;
    await mutate(async () => {
      storeTask(
        previous
          ? await api.editTask({ id: previous.id, revision: previous.revision, changes: value })
          : await api.createTask(value)
      );
      setTaskForm(null);
      if (!previous) {
        setFilter('open');
        setMine(false);
        setQuery('');
      }
    });
  };
  const saveGroup = async (value: GroupCreate) => {
    const previous = groupForm?.group;
    const { kind: _kind, ...changes } = value;
    await mutate(async () => {
      const saved = previous
        ? await api.editPlannerGroup({ id: previous.id, revision: previous.revision, changes })
        : await api.createPlannerGroup(value);
      storeGroup(saved);
      setOpenGroup(saved.id);
      setGroupForm(null);
      setShowArchivedGroups(false);
    });
  };
  const stateTask = (task: PlannerTask, action: TaskState['action']) => {
    void mutate(async () => {
      storeTask(await api.taskState({ id: task.id, revision: task.revision, action }));
    }).catch(() => undefined);
  };
  const archiveGroup = (group: PlannerGroup) => {
    if (
      !group.archived &&
      !window.confirm('Archive this record? Linked tasks and documents will be kept.')
    )
      return;
    void mutate(async () => {
      storeGroup(
        await api.editPlannerGroup({
          id: group.id,
          revision: group.revision,
          changes: { archived: !group.archived }
        })
      );
      setOpenGroup(null);
    }).catch(() => undefined);
  };
  const personName = (id: string | null) =>
    people.find((person) => person.id === id)?.displayName ?? 'Anyone';
  const groupName = (id: string | null) => data?.groups.find((group) => group.id === id)?.title;
  const ownIds = new Set(
    people.filter((person) => person.linkedUserId === currentUserId).map((person) => person.id)
  );
  const active = data?.tasks.filter(isOpen) ?? [];
  const normal = active.filter((task) => task.kind !== 'shopping');
  const overdue = normal.filter(
    (task) => task.dueDate !== null && task.dueDate < (data?.today ?? '')
  ).length;
  const due = normal.filter((task) => task.dueDate === data?.today).length;
  const shopping = active.filter((task) => task.kind === 'shopping').length;
  const filtered = (data?.tasks ?? [])
    .filter((task) => {
      if (panel === 'shopping' ? task.kind !== 'shopping' : task.kind === 'shopping') return false;
      if (mine && (!task.assigneeId || !ownIds.has(task.assigneeId))) return false;
      if (
        query.trim() &&
        !task.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
      )
        return false;
      if (filter === 'archived') return task.archived;
      if (task.archived) return false;
      if (filter === 'done') return task.status === 'done';
      if (task.status !== 'open') return false;
      return filter !== 'due' || isDue(task, data?.today ?? '');
    })
    .sort(
      (a, b) =>
        (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31') ||
        a.title.localeCompare(b.title)
    );
  const editing = Boolean(taskForm || groupForm);
  const row = (task: PlannerTask) => {
    const repeatFuture =
      task.repeatRule !== 'none' && task.dueDate !== null && task.dueDate > (data?.today ?? '');
    return (
      <div
        key={task.id}
        className={'planner-row' + (selection?.id === task.id ? ' planner-selected' : '')}
      >
        <div className="planner-row-main">
          <strong className={task.status === 'done' ? 'planner-done' : undefined}>
            {task.title}
          </strong>
          <span className="planner-detail">
            {[
              task.quantity,
              task.assigneeId ? personName(task.assigneeId) : 'Anyone',
              groupName(task.groupId),
              task.dueDate ? 'Due ' + task.dueDate : null,
              task.repeatRule !== 'none' ? task.repeatRule : null,
              task.costPence !== null ? pounds(task.costPence) : null
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          {task.notes ? <span className="planner-detail">{task.notes}</span> : null}
          {task.archived ? (
            <span className="planner-detail">Archived</span>
          ) : task.status === 'done' ? (
            <span className="planner-detail">Completed</span>
          ) : task.dueDate && task.dueDate < (data?.today ?? '') ? (
            <span className="planner-warning">Overdue</span>
          ) : null}
          {task.repeatRule !== 'none' && task.lastCompletedAt ? (
            <span className="planner-detail">
              Last completed {task.lastCompletedAt.slice(0, 10)}
            </span>
          ) : null}
        </div>
        <div className="planner-actions">
          {task.archived ? (
            <button
              type="button"
              className="text-button pressable"
              disabled={busy || editing}
              aria-label={'Restore ' + task.title}
              onClick={() => stateTask(task, 'restore')}
            >
              Restore
            </button>
          ) : (
            <>
              {task.status === 'done' ? (
                <button
                  type="button"
                  className="text-button pressable"
                  disabled={busy || editing}
                  aria-label={'Reopen ' + task.title}
                  onClick={() => stateTask(task, 'reopen')}
                >
                  Reopen
                </button>
              ) : (
                <button
                  type="button"
                  className="small-primary pressable planner-action-button"
                  disabled={busy || editing || repeatFuture}
                  aria-label={'Complete ' + task.title}
                  onClick={() => stateTask(task, 'complete')}
                >
                  <Check size={16} aria-hidden="true" />
                </button>
              )}
              {task.previousDueDate ? (
                <button
                  type="button"
                  className="text-button pressable"
                  disabled={busy || editing}
                  aria-label={'Undo last completion of ' + task.title}
                  onClick={() => stateTask(task, 'reopen')}
                >
                  Undo last
                </button>
              ) : null}
              <button
                type="button"
                className="text-button pressable"
                disabled={busy || editing}
                aria-label={'Edit ' + task.title}
                onClick={() => setTaskForm({ kind: task.kind, task })}
              >
                Edit
              </button>
              <button
                type="button"
                className="text-button pressable"
                disabled={busy || editing}
                aria-label={'Archive ' + task.title}
                onClick={() => stateTask(task, 'archive')}
              >
                Archive
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <section ref={container} className="planner" aria-labelledby="planner-heading">
      <div className="planner-heading">
        <div>
          <span className="eyebrow">Shared with your household</span>
          <h2 id="planner-heading">Household planner</h2>
        </div>
        <button
          type="button"
          className="icon-button pressable"
          aria-label="Refresh household planner"
          disabled={loading || busy}
          onClick={() => setReload((value) => value + 1)}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      <div className="planner-tabs" role="group" aria-label="Planner sections">
        {panels.map((item) => (
          <button
            key={item.id}
            type="button"
            className="planner-tab pressable"
            aria-pressed={panel === item.id}
            disabled={busy || editing}
            onClick={() => {
              setPanel(item.id);
              setQuick('');
              setQuery('');
              setFilter('open');
              setMine(false);
              setOpenGroup(null);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {error ? (
        <p className="planner-error" role="alert">
          {error}{' '}
          <button
            type="button"
            className="text-button pressable"
            disabled={busy || loading}
            onClick={() => setReload((value) => value + 1)}
          >
            Refresh
          </button>
        </p>
      ) : null}
      {loading ? (
        <p className="planner-detail" role="status">
          {data ? 'Refreshing planner…' : 'Loading household planner…'}
        </p>
      ) : null}
      {data?.truncated ? (
        <p className="planner-warning" role="status">
          Showing the first 100 tasks and 100 records. Counts and plan progress are for the loaded
          records only; use search to find other items.
        </p>
      ) : null}
      {data ? (
        <>
          {panel === 'today' || panel === 'shopping' ? (
            <>
              {panel === 'today' ? (
                <div className="planner-metrics">
                  <div>
                    <strong>{overdue}</strong>
                    <span>Overdue</span>
                  </div>
                  <div>
                    <strong>{due}</strong>
                    <span>Due today</span>
                  </div>
                  <div>
                    <strong>{normal.length}</strong>
                    <span>Open tasks</span>
                  </div>
                </div>
              ) : (
                <p className="planner-detail">
                  {shopping} item{shopping === 1 ? '' : 's'} to buy · shared shopping list
                </p>
              )}
              <form className="planner-capture" onSubmit={(event) => void quickAdd(event)}>
                <label className="field-label">
                  {panel === 'shopping' ? 'Quick shopping item' : 'Quick task'}
                  <input
                    value={quick}
                    maxLength={160}
                    disabled={busy || editing}
                    onChange={(event) => setQuick(event.target.value)}
                    placeholder={
                      panel === 'shopping' ? 'e.g. Oat milk' : 'e.g. Book boiler service'
                    }
                  />
                </label>
                <button
                  type="submit"
                  className="small-primary pressable"
                  disabled={busy || editing || !quick.trim()}
                >
                  <Plus size={16} aria-hidden="true" /> Add
                </button>
              </form>
              <div className="planner-toolbar">
                <label className="field-label">
                  Show
                  <select
                    aria-label="Show"
                    value={filter}
                    disabled={busy || editing}
                    onChange={(event) => setFilter(event.target.value as Filter)}
                  >
                    <option value="open">Open</option>
                    <option value="due">Due & overdue</option>
                    <option value="done">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </label>
                <label className="field-label">
                  Assigned
                  <select
                    aria-label="Assigned"
                    value={mine ? 'mine' : 'all'}
                    disabled={busy || editing}
                    onChange={(event) => setMine(event.target.value === 'mine')}
                  >
                    <option value="all">Everyone</option>
                    <option value="mine">Me</option>
                  </select>
                </label>
                <label className="field-label">
                  Filter by name
                  <input
                    value={query}
                    disabled={busy || editing}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
              </div>
              <button
                type="button"
                className="text-button pressable"
                disabled={busy || editing}
                onClick={() => setTaskForm({ kind: panel === 'shopping' ? 'shopping' : 'task' })}
              >
                {panel === 'shopping' ? 'Add item with details' : 'Add task with details'}
              </button>
              <div className="planner-list">
                {filtered.length ? (
                  filtered.map(row)
                ) : (
                  <p className="planner-empty">
                    {filter === 'open' && !query && !mine
                      ? 'Nothing on this list yet. Add an item or ask Casa.'
                      : 'No items match this view.'}
                  </p>
                )}
              </div>
              {panel === 'today' ? (
                <>
                  <PlannerSchedulePanel
                    today={data.today}
                    people={people}
                    refreshKey={refreshKey + reload}
                    onChanged={onChanged}
                    compact
                  />
                  <section className="planner-subsection">
                    <h3>Upcoming plans and warranties</h3>
                    {data.groups
                      .filter(
                        (group) =>
                          !group.archived &&
                          Boolean(
                            (group.targetDate ?? group.warrantyDate) &&
                            (group.targetDate ?? group.warrantyDate)! <= shiftDate(data.today, 30)
                          )
                      )
                      .slice(0, 5)
                      .map((group) => (
                        <div className="planner-row" key={group.id}>
                          <div className="planner-row-main">
                            <strong>{group.title}</strong>
                            <span className="planner-detail">
                              {group.kind === 'plan' ? 'Target' : 'Warranty'}{' '}
                              {group.targetDate ?? group.warrantyDate}
                            </span>
                          </div>
                          <button
                            className="text-button pressable"
                            type="button"
                            disabled={busy || editing}
                            onClick={() => {
                              setPanel(group.kind === 'plan' ? 'plans' : 'assets');
                              setOpenGroup(group.id);
                              setShowArchivedGroups(false);
                            }}
                          >
                            Review
                          </button>
                        </div>
                      ))}
                    {!data.groups.some(
                      (group) =>
                        !group.archived &&
                        Boolean(
                          (group.targetDate ?? group.warrantyDate) &&
                          (group.targetDate ?? group.warrantyDate)! <= shiftDate(data.today, 30)
                        )
                    ) ? (
                      <p className="planner-empty">
                        No recorded plan targets or warranty dates due in the next 30 days.
                      </p>
                    ) : null}
                  </section>
                </>
              ) : null}
            </>
          ) : null}
          {panel === 'plans' || panel === 'assets' ? (
            <>
              <div className="planner-heading">
                <h3>{panel === 'plans' ? 'Life-event plans' : 'Home assets'}</h3>
                <button
                  type="button"
                  className="small-primary pressable"
                  disabled={busy || editing}
                  onClick={() => setGroupForm({ kind: panel === 'plans' ? 'plan' : 'asset' })}
                >
                  {panel === 'plans' ? 'New plan' : 'New asset'}
                </button>
              </div>
              <p className="planner-detail">
                {panel === 'plans'
                  ? 'Keep related tasks and documents together for trips, family events and other projects.'
                  : 'Keep warranties, document links and maintenance history in one place.'}
              </p>
              {documentError ? (
                <p role="status" className="planner-warning">
                  Document list unavailable. Existing links are kept; refresh to choose a new
                  document.
                </p>
              ) : null}
              <button
                type="button"
                className="text-button pressable"
                disabled={busy || editing}
                onClick={() => setShowArchivedGroups((value) => !value)}
              >
                {showArchivedGroups ? 'Show active records' : 'Show archived records'}
              </button>
              <div className="planner-list">
                {data.groups
                  .filter(
                    (group) =>
                      group.kind === (panel === 'plans' ? 'plan' : 'asset') &&
                      group.archived === showArchivedGroups
                  )
                  .map((group) => {
                    const tasks = data.tasks.filter(
                      (task) => task.groupId === group.id && !task.archived
                    );
                    const done = tasks.filter((task) => task.status === 'done').length;
                    const completedMaintenance = tasks.filter(
                      (task) => task.kind === 'maintenance' && task.status === 'done'
                    );
                    const knownCost = completedMaintenance.reduce(
                      (sum, task) => sum + (task.costPence ?? 0),
                      0
                    );
                    const expanded = openGroup === group.id;
                    return (
                      <article
                        className={
                          'planner-group' + (selection?.id === group.id ? ' planner-selected' : '')
                        }
                        key={group.id}
                      >
                        <div className="planner-heading">
                          <div className="planner-row-main">
                            <h4>{group.title}</h4>
                            <span className="planner-detail">
                              {[
                                group.category,
                                group.targetDate ? 'Target ' + group.targetDate : null,
                                group.warrantyDate ? 'Warranty ' + group.warrantyDate : null,
                                group.purchaseDate ? 'Purchased ' + group.purchaseDate : null
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="text-button pressable"
                            aria-expanded={expanded}
                            disabled={busy || editing}
                            onClick={() => setOpenGroup(expanded ? null : group.id)}
                          >
                            {expanded ? 'Close' : 'View'}
                          </button>
                        </div>
                        {group.kind === 'plan' ? (
                          <>
                            <progress
                              aria-label={'Progress for ' + group.title}
                              max={Math.max(1, tasks.length)}
                              value={done}
                            />
                            <span className="planner-detail">
                              {done} of {tasks.length} linked tasks complete
                            </span>
                          </>
                        ) : (
                          <span className="planner-detail">
                            {completedMaintenance.length} completed maintenance record
                            {completedMaintenance.length === 1 ? '' : 's'} · {pounds(knownCost)}{' '}
                            recorded costs
                            {completedMaintenance.some((task) => task.costPence === null)
                              ? ' (incomplete)'
                              : ''}
                          </span>
                        )}
                        {expanded ? (
                          <div className="planner-subsection">
                            {group.notes ? <p className="planner-detail">{group.notes}</p> : null}
                            {group.documentId ? (
                              <p className="planner-detail">
                                Document:{' '}
                                {documents.find((doc) => doc.id === group.documentId)?.title ??
                                  'Linked household document'}
                              </p>
                            ) : null}
                            {group.warrantyDate && group.warrantyDate <= data.today ? (
                              <p className="planner-warning">Recorded warranty date has passed.</p>
                            ) : null}
                            <div className="planner-actions">
                              {!group.archived ? (
                                <>
                                  <button
                                    type="button"
                                    className="small-primary pressable"
                                    disabled={busy || editing}
                                    onClick={() =>
                                      setTaskForm({
                                        kind: group.kind === 'asset' ? 'maintenance' : 'task',
                                        groupId: group.id
                                      })
                                    }
                                  >
                                    {group.kind === 'asset' ? 'Add maintenance' : 'Add linked task'}
                                  </button>
                                  <button
                                    type="button"
                                    className="text-button pressable"
                                    disabled={busy || editing}
                                    onClick={() => setGroupForm({ kind: group.kind, group })}
                                  >
                                    Edit record
                                  </button>
                                </>
                              ) : null}
                              <button
                                type="button"
                                className="text-button pressable"
                                disabled={busy || editing}
                                onClick={() => archiveGroup(group)}
                              >
                                {group.archived ? 'Restore record' : 'Archive record'}
                              </button>
                            </div>
                            {tasks.length ? (
                              <div className="planner-list">{tasks.map(row)}</div>
                            ) : (
                              <p className="planner-empty">No linked tasks yet.</p>
                            )}
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
              </div>
              {!data.groups.some(
                (group) =>
                  group.kind === (panel === 'plans' ? 'plan' : 'asset') &&
                  group.archived === showArchivedGroups
              ) ? (
                <p className="planner-empty">
                  {showArchivedGroups
                    ? 'No archived records.'
                    : 'Add your first record to get started.'}
                </p>
              ) : null}
            </>
          ) : null}
          {panel === 'schedule' ? (
            <PlannerSchedulePanel
              today={data.today}
              people={people}
              refreshKey={refreshKey + reload}
              onChanged={onChanged}
            />
          ) : null}
          {panel === 'money' ? (
            <PlannerMoney
              budget={data.budget}
              refreshKey={refreshKey + reload}
              onSaved={onChanged}
            />
          ) : null}
          {taskForm ? (
            <TaskEditor
              key={taskForm.task?.id ?? 'new-' + taskForm.kind + '-' + (taskForm.groupId ?? '')}
              task={taskForm.task}
              kind={taskForm.kind}
              defaultGroupId={taskForm.groupId}
              people={people}
              groups={data.groups}
              busy={busy}
              onSave={saveTask}
              onCancel={() => setTaskForm(null)}
            />
          ) : null}
          {groupForm ? (
            <GroupEditor
              key={groupForm.group?.id ?? 'new-' + groupForm.kind}
              group={groupForm.group}
              kind={groupForm.kind}
              documents={documents}
              busy={busy}
              onSave={saveGroup}
              onCancel={() => setGroupForm(null)}
            />
          ) : null}
        </>
      ) : null}
      {!data && !loading && !error ? (
        <p className="planner-empty">Planner unavailable. Refresh to try again.</p>
      ) : null}
    </section>
  );
}
