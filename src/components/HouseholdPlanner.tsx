import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Plus, RefreshCw, Flag, Package, ChevronDown, ChevronRight } from 'lucide-react';
import { TaskRow } from './TaskRow';
import { Sheet } from './Sheet';
import { api } from '../api';
import type {
  PlannerSnapshot,
  PlannerTask,
  PlannerGroup,
  TaskCreate,
  TaskState,
  GroupCreate
} from '../../shared/planner';
import type { Person, HouseholdSearchResult, HouseholdDocument } from '../types';
import { TaskEditor, GroupEditor } from './PlannerEditors';
import { PlannerSchedulePanel } from './PlannerSchedule';
import { PlannerMoney, pounds } from './PlannerMoney';

const panels = [
  { id: 'today', label: 'Tasks' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'plans', label: 'Plans' },
  { id: 'assets', label: 'Assets' },
  { id: 'schedule', label: 'Agenda' },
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
  selection,
  panel
}: {
  people: Person[];
  currentUserId: string;
  refreshKey: number;
  onChanged: () => void;
  selection: HouseholdSearchResult | null;
  panel: Panel;
}) {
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
      setFilter(task.archived ? 'archived' : task.status === 'done' ? 'done' : 'open');
      if (!task.archived) setTaskForm({ kind: task.kind, task });
    } else if (group) {
      setShowArchivedGroups(group.archived);
      setOpenGroup(group.id);
    } else {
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
  const row = (task: PlannerTask) => (
    <TaskRow
      key={task.id}
      task={task}
      today={data?.today ?? ''}
      person={people.find((person) => person.id === task.assigneeId)}
      group={groupName(task.groupId)}
      disabled={busy || editing}
      selected={selection?.id === task.id}
      onEdit={() => setTaskForm({ kind: task.kind, task })}
      onState={(action) => stateTask(task, action)}
    />
  );

  return (
    <section ref={container} className="planner" aria-labelledby="planner-heading">
      <div className="planner-heading">
        <div>
          <span className="eyebrow">Shared with your household</span>
          <h1 id="planner-heading">{panels.find((item) => item.id === panel)?.label}</h1>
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
              <details className="disclosure">
                <summary>
                  <span>Filters</span>
                  {filter !== 'open' || mine || query.trim() ? (
                    <span className="disclosure-indicator">Active</span>
                  ) : null}
                  <ChevronDown className="disclosure-chevron" size={16} aria-hidden="true" />
                </summary>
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
              </details>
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
            </>
          ) : null}
          {panel === 'plans' || panel === 'assets' ? (
            <>
              <div className="planner-heading">
                <h2>{panel === 'plans' ? 'Life-event plans' : 'Home assets'}</h2>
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
                            <h3 className="icon-heading">
                              {group.kind === 'plan' ? (
                                <Flag size={20} aria-hidden="true" />
                              ) : (
                                <Package size={20} aria-hidden="true" />
                              )}
                              {group.title}
                            </h3>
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
                            {expanded ? (
                              <>
                                <ChevronDown size={16} aria-hidden="true" /> Close
                              </>
                            ) : (
                              <>
                                <ChevronRight size={16} aria-hidden="true" /> View
                              </>
                            )}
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
            <Sheet
              title={
                taskForm.task
                  ? 'Edit task'
                  : taskForm.kind === 'shopping'
                    ? 'Add shopping item'
                    : taskForm.kind === 'maintenance'
                      ? 'Add maintenance'
                      : 'Add task'
              }
              busy={busy}
              onClose={() => setTaskForm(null)}
              registry
            >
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
            </Sheet>
          ) : null}
          {groupForm ? (
            <Sheet
              title={
                groupForm.group
                  ? 'Edit record'
                  : groupForm.kind === 'plan'
                    ? 'New plan'
                    : 'New asset'
              }
              busy={busy}
              onClose={() => setGroupForm(null)}
              registry
            >
              <GroupEditor
                key={groupForm.group?.id ?? 'new-' + groupForm.kind}
                group={groupForm.group}
                kind={groupForm.kind}
                documents={documents}
                busy={busy}
                onSave={saveGroup}
                onCancel={() => setGroupForm(null)}
              />
            </Sheet>
          ) : null}
        </>
      ) : null}
      {!data && !loading && !error ? (
        <p className="planner-empty">Planner unavailable. Refresh to try again.</p>
      ) : null}
    </section>
  );
}
