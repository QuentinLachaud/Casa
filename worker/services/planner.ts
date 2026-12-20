import type { RequestContext } from '../domain';
import { CasaError } from '../errors';
import type { PeopleService } from './peopleService';
import type { RotaService } from './rotaService';
import {
  budgetSchema,
  exceptionSchema,
  groupCreateSchema,
  groupEditSchema,
  groupOutput,
  groupQuerySchema,
  listQuerySchema,
  localDay,
  nextRepeatDate,
  plannerOutput,
  scheduleQuerySchema,
  shiftDate,
  taskCreateSchema,
  taskEditSchema,
  taskOutput,
  taskStateSchema,
  weekday,
  type PlannerTask,
  type PlannerGroup,
  type PlannerBudget,
  type PlannerSchedule
} from '../../shared/planner';

const taskColumns =
  'id, kind, title, notes, assignee_id AS assigneeId, group_id AS groupId, due_date AS dueDate, repeat_rule AS repeatRule, quantity, cost_pence AS costPence, status, archived, last_completed_at AS lastCompletedAt, previous_due_date AS previousDueDate, revision';
const groupColumns =
  'id, kind, title, category, notes, target_date AS targetDate, purchase_date AS purchaseDate, warranty_date AS warrantyDate, document_id AS documentId, archived, revision';
type TaskRow = Omit<PlannerTask, 'archived'> & { archived: number };
type GroupRow = Omit<PlannerGroup, 'archived'> & { archived: number };
function taskDto(row: TaskRow) {
  return taskOutput.parse({ ...row, archived: Boolean(row.archived) });
}
function groupDto(row: GroupRow) {
  return groupOutput.parse({ ...row, archived: Boolean(row.archived) });
}
function checkRevision(actual: number, expected: number) {
  if (actual !== expected)
    throw new CasaError('conflict', 'This record changed. Refresh and try again.');
}
function changed(result: D1Result) {
  if (result.meta.changes !== 1)
    throw new CasaError('conflict', 'This record changed. Refresh and try again.');
}
function validTask(task: PlannerTask) {
  if (task.repeatRule !== 'none' && (!task.dueDate || task.kind === 'shopping'))
    throw new CasaError(
      'invalid',
      'A repeating task needs a due date and cannot be a shopping item.'
    );
  if (task.kind !== 'maintenance' && task.costPence !== null)
    throw new CasaError('invalid', 'A cost is only available on a maintenance task.');
  if (task.kind !== 'shopping' && task.quantity !== null)
    throw new CasaError('invalid', 'Quantity is only available on a shopping item.');
}
function validGroup(group: PlannerGroup) {
  if (
    (group.kind === 'plan' && (group.purchaseDate || group.warrantyDate)) ||
    (group.kind === 'asset' && group.targetDate)
  )
    throw new CasaError('invalid', 'Dates must match the type of record.');
}
type ExceptionRow = {
  rotaItemId: string;
  date: string;
  mode: 'normal' | 'skip' | 'handover';
  personId: string | null;
  note: string | null;
  revision: number;
};

export class PlannerService {
  constructor(
    private readonly db: D1Database,
    private readonly people: PeopleService,
    private readonly rota: RotaService
  ) {}

  private async getTask(context: RequestContext, id: string) {
    const row = await this.db
      .prepare('SELECT ' + taskColumns + ' FROM planner_tasks WHERE household_id = ? AND id = ?')
      .bind(context.householdId, id)
      .first<TaskRow>();
    if (!row) throw new CasaError('not-found', 'Task not found.');
    return taskDto(row);
  }
  private async getGroup(context: RequestContext, id: string) {
    const row = await this.db
      .prepare('SELECT ' + groupColumns + ' FROM planner_groups WHERE household_id = ? AND id = ?')
      .bind(context.householdId, id)
      .first<GroupRow>();
    if (!row) throw new CasaError('not-found', 'Plan or asset not found.');
    return groupDto(row);
  }
  private async validateTask(
    context: RequestContext,
    task: PlannerTask,
    existingGroupId?: string | null
  ) {
    validTask(task);
    if (task.assigneeId)
      await this.people.assertPeopleBelongToHousehold(context, [task.assigneeId]);
    if (task.groupId) {
      const group = await this.getGroup(context, task.groupId);
      if (group.archived && group.id !== existingGroupId)
        throw new CasaError('invalid', 'Choose an active plan or asset.');
    }
  }
  private async validateGroup(context: RequestContext, group: PlannerGroup) {
    validGroup(group);
    if (group.documentId) {
      const doc = await this.db
        .prepare('SELECT id FROM household_documents WHERE household_id = ? AND id = ?')
        .bind(context.householdId, group.documentId)
        .first();
      if (!doc) throw new CasaError('invalid', 'Choose a document from this household.');
    }
  }
  async listTasks(context: RequestContext, raw: unknown) {
    const input = listQuerySchema.parse(raw);
    const limit = input.limit ?? 40;
    const where = ['household_id = ?'];
    const args: Array<string | number> = [context.householdId];
    if (!input.includeArchived) where.push('archived = 0');
    if (input.kind) {
      where.push('kind = ?');
      args.push(input.kind);
    }
    if (input.query) {
      where.push('instr(lower(title), lower(?)) > 0');
      args.push(input.query);
    }
    const result = await this.db
      .prepare(
        'SELECT ' +
          taskColumns +
          ' FROM planner_tasks WHERE ' +
          where.join(' AND ') +
          " ORDER BY archived, status = 'done', due_date IS NULL, due_date, updated_at DESC, id LIMIT ?"
      )
      .bind(...args, limit + 1)
      .all<TaskRow>();
    return {
      items: result.results.slice(0, limit).map(taskDto),
      truncated: result.results.length > limit
    };
  }
  async listGroups(context: RequestContext, raw: unknown) {
    const input = groupQuerySchema.parse(raw);
    const limit = input.limit ?? 40;
    const where = ['household_id = ?'];
    const args: Array<string | number> = [context.householdId];
    if (!input.includeArchived) where.push('archived = 0');
    if (input.kind) {
      where.push('kind = ?');
      args.push(input.kind);
    }
    if (input.query) {
      where.push('instr(lower(title), lower(?)) > 0');
      args.push(input.query);
    }
    const result = await this.db
      .prepare(
        'SELECT ' +
          groupColumns +
          ' FROM planner_groups WHERE ' +
          where.join(' AND ') +
          ' ORDER BY archived, title COLLATE NOCASE, id LIMIT ?'
      )
      .bind(...args, limit + 1)
      .all<GroupRow>();
    return {
      items: result.results.slice(0, limit).map(groupDto),
      truncated: result.results.length > limit
    };
  }
  async budget(context: RequestContext): Promise<PlannerBudget> {
    return (
      (await this.db
        .prepare(
          'SELECT monthly_limit_pence AS monthlyLimitPence, revision FROM planner_budget WHERE household_id = ?'
        )
        .bind(context.householdId)
        .first<PlannerBudget>()) ?? { monthlyLimitPence: null, revision: 0 }
    );
  }
  async snapshot(context: RequestContext) {
    const [tasks, groups, budget] = await Promise.all([
      this.listTasks(context, { includeArchived: true, limit: 100 }),
      this.listGroups(context, { includeArchived: true, limit: 100 }),
      this.budget(context)
    ]);
    return plannerOutput.parse({
      today: localDay(context.timezone),
      tasks: tasks.items,
      groups: groups.items,
      budget,
      truncated: tasks.truncated || groups.truncated
    });
  }
  async createTask(context: RequestContext, raw: unknown) {
    const input = taskCreateSchema.parse(raw);
    const task: PlannerTask = {
      id: crypto.randomUUID(),
      kind: input.kind,
      title: input.title,
      notes: input.notes ?? null,
      assigneeId: input.assigneeId ?? null,
      groupId: input.groupId ?? null,
      dueDate: input.dueDate ?? null,
      repeatRule: input.repeatRule ?? 'none',
      quantity: input.quantity ?? null,
      costPence: input.costPence ?? null,
      status: 'open',
      archived: false,
      lastCompletedAt: null,
      previousDueDate: null,
      revision: 1
    };
    await this.validateTask(context, task);
    await this.db
      .prepare(
        'INSERT INTO planner_tasks (id,household_id,kind,title,notes,assignee_id,group_id,due_date,repeat_rule,quantity,cost_pence,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
      )
      .bind(
        task.id,
        context.householdId,
        task.kind,
        task.title,
        task.notes,
        task.assigneeId,
        task.groupId,
        task.dueDate,
        task.repeatRule,
        task.quantity,
        task.costPence,
        new Date().toISOString()
      )
      .run();
    return task;
  }
  private async persistTask(context: RequestContext, task: PlannerTask, expected: number) {
    changed(
      await this.db
        .prepare(
          'UPDATE planner_tasks SET kind=?,title=?,notes=?,assignee_id=?,group_id=?,due_date=?,repeat_rule=?,quantity=?,cost_pence=?,status=?,archived=?,last_completed_at=?,previous_due_date=?,revision=revision+1,updated_at=? WHERE household_id=? AND id=? AND revision=?'
        )
        .bind(
          task.kind,
          task.title,
          task.notes,
          task.assigneeId,
          task.groupId,
          task.dueDate,
          task.repeatRule,
          task.quantity,
          task.costPence,
          task.status,
          Number(task.archived),
          task.lastCompletedAt,
          task.previousDueDate,
          new Date().toISOString(),
          context.householdId,
          task.id,
          expected
        )
        .run()
    );
    return { ...task, revision: expected + 1 };
  }
  async editTask(context: RequestContext, raw: unknown) {
    const input = taskEditSchema.parse(raw);
    const existing = await this.getTask(context, input.id);
    checkRevision(existing.revision, input.revision);
    if (existing.archived) throw new CasaError('invalid', 'Restore this task before editing it.');
    const task = { ...existing, ...input.changes };
    if (task.dueDate !== existing.dueDate || task.repeatRule !== existing.repeatRule)
      task.previousDueDate = null;
    if (task.status === 'done' && task.repeatRule !== 'none')
      throw new CasaError('invalid', 'Reopen this task before setting a repeat.');
    await this.validateTask(context, task, existing.groupId);
    return this.persistTask(context, task, input.revision);
  }
  async stateTask(context: RequestContext, raw: unknown) {
    const input = taskStateSchema.parse(raw);
    const task = await this.getTask(context, input.id);
    checkRevision(task.revision, input.revision);
    if (input.action === 'archive' || input.action === 'restore') {
      const archived = input.action === 'archive';
      if (archived === task.archived) return task;
      task.archived = archived;
    } else {
      if (task.archived)
        throw new CasaError('invalid', 'Restore this task before changing its completion.');
      if (input.action === 'complete') {
        if (task.status === 'done') return task;
        task.lastCompletedAt = new Date().toISOString();
        if (task.repeatRule !== 'none' && task.dueDate) {
          if (task.dueDate > localDay(context.timezone))
            throw new CasaError('invalid', 'This repeating occurrence is not due yet.');
          task.previousDueDate = task.dueDate;
          task.dueDate = nextRepeatDate(task.dueDate, localDay(context.timezone), task.repeatRule);
        } else task.status = 'done';
      } else if (task.status === 'done') {
        task.status = 'open';
        task.lastCompletedAt = null;
      } else if (task.previousDueDate) {
        task.dueDate = task.previousDueDate;
        task.previousDueDate = null;
        task.lastCompletedAt = null;
      } else return task;
    }
    return this.persistTask(context, task, input.revision);
  }
  async createGroup(context: RequestContext, raw: unknown) {
    const input = groupCreateSchema.parse(raw);
    const group: PlannerGroup = {
      id: crypto.randomUUID(),
      kind: input.kind,
      title: input.title,
      category: input.category ?? null,
      notes: input.notes ?? null,
      targetDate: input.targetDate ?? null,
      purchaseDate: input.purchaseDate ?? null,
      warrantyDate: input.warrantyDate ?? null,
      documentId: input.documentId ?? null,
      archived: false,
      revision: 1
    };
    await this.validateGroup(context, group);
    await this.db
      .prepare(
        'INSERT INTO planner_groups (id,household_id,kind,title,category,notes,target_date,purchase_date,warranty_date,document_id,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)'
      )
      .bind(
        group.id,
        context.householdId,
        group.kind,
        group.title,
        group.category,
        group.notes,
        group.targetDate,
        group.purchaseDate,
        group.warrantyDate,
        group.documentId,
        new Date().toISOString()
      )
      .run();
    return group;
  }
  async editGroup(context: RequestContext, raw: unknown) {
    const input = groupEditSchema.parse(raw);
    const existing = await this.getGroup(context, input.id);
    checkRevision(existing.revision, input.revision);
    const group = { ...existing, ...input.changes };
    await this.validateGroup(context, group);
    changed(
      await this.db
        .prepare(
          'UPDATE planner_groups SET title=?,category=?,notes=?,target_date=?,purchase_date=?,warranty_date=?,document_id=?,archived=?,revision=revision+1,updated_at=? WHERE household_id=? AND id=? AND revision=?'
        )
        .bind(
          group.title,
          group.category,
          group.notes,
          group.targetDate,
          group.purchaseDate,
          group.warrantyDate,
          group.documentId,
          Number(group.archived),
          new Date().toISOString(),
          context.householdId,
          group.id,
          input.revision
        )
        .run()
    );
    return { ...group, revision: input.revision + 1 };
  }
  async setBudget(context: RequestContext, raw: unknown) {
    const input = budgetSchema.parse(raw);
    if (input.revision === 0) {
      changed(
        await this.db
          .prepare(
            'INSERT INTO planner_budget (household_id,monthly_limit_pence) VALUES (?,?) ON CONFLICT(household_id) DO NOTHING'
          )
          .bind(context.householdId, input.monthlyLimitPence)
          .run()
      );
    } else {
      changed(
        await this.db
          .prepare(
            'UPDATE planner_budget SET monthly_limit_pence=?,revision=revision+1 WHERE household_id=? AND revision=?'
          )
          .bind(input.monthlyLimitPence, context.householdId, input.revision)
          .run()
      );
    }
    return { monthlyLimitPence: input.monthlyLimitPence, revision: input.revision + 1 };
  }
  async schedule(context: RequestContext, raw: unknown): Promise<PlannerSchedule> {
    const date = scheduleQuerySchema.parse(raw).date ?? localDay(context.timezone);
    const previous = shiftDate(date, -1);
    const [rota, people, result] = await Promise.all([
      this.rota.list(context, {}),
      this.people.list(context),
      this.db
        .prepare(
          'SELECT rota_item_id AS rotaItemId, occurrence_date AS date, mode, person_id AS personId, note, revision FROM planner_rota_exceptions WHERE household_id=? AND occurrence_date IN (?,?)'
        )
        .bind(context.householdId, date, previous)
        .all<ExceptionRow>()
    ]);
    const rows: PlannerSchedule['rows'] = [];
    for (const occurrenceDate of [previous, date]) {
      for (const item of rota) {
        if (!item.weekdays.includes(weekday(occurrenceDate))) continue;
        const offset = occurrenceDate === previous ? -1440 : 0;
        const startMinute = Math.max(0, item.startMinute + offset);
        const endMinute = Math.min(1440, item.startMinute + item.durationMinutes + offset);
        if (endMinute <= startMinute) continue;
        const exception = result.results.find(
          (row) => row.rotaItemId === item.id && row.date === occurrenceDate
        );
        const handover =
          exception?.mode === 'handover'
            ? people.find((person) => person.id === exception.personId)
            : undefined;
        rows.push({
          rotaItemId: item.id,
          title: item.title,
          startMinute,
          endMinute,
          people:
            exception?.mode === 'skip'
              ? []
              : (handover ? [handover] : item.people).map(({ id, displayName }) => ({
                  id,
                  displayName
                })),
          mode: exception?.mode ?? 'normal',
          note: exception?.note ?? null,
          revision: exception?.revision ?? 0,
          conflicts: [],
          occurrenceDate
        });
      }
    }
    for (const [index, row] of rows.entries()) {
      for (const other of rows.slice(index + 1)) {
        if (
          row.startMinute < other.endMinute &&
          other.startMinute < row.endMinute &&
          row.people.some((person) => other.people.some((candidate) => candidate.id === person.id))
        ) {
          row.conflicts.push(other.title);
          other.conflicts.push(row.title);
        }
      }
    }
    return {
      date,
      rows: rows.sort((a, b) => a.startMinute - b.startMinute || a.title.localeCompare(b.title))
    };
  }
  async setException(context: RequestContext, raw: unknown) {
    const input = exceptionSchema.parse(raw);
    const item = await this.rota.get(context, { rotaItemId: input.rotaItemId });
    if (input.mode !== 'reset' && !item.weekdays.includes(weekday(input.date)))
      throw new CasaError('invalid', 'This responsibility does not occur on that date.');
    if (input.mode === 'handover') {
      if (!input.personId) throw new CasaError('invalid', 'Choose who will take over.');
      await this.people.assertPeopleBelongToHousehold(context, [input.personId]);
    }
    const mode = input.mode === 'reset' ? 'normal' : input.mode;
    const personId = mode === 'handover' ? (input.personId ?? null) : null;
    const note = mode === 'normal' ? null : (input.note ?? null);
    if (input.revision === 0) {
      changed(
        await this.db
          .prepare(
            'INSERT INTO planner_rota_exceptions (household_id,rota_item_id,occurrence_date,mode,person_id,note) VALUES (?,?,?,?,?,?) ON CONFLICT(household_id,rota_item_id,occurrence_date) DO NOTHING'
          )
          .bind(context.householdId, item.id, input.date, mode, personId, note)
          .run()
      );
    } else {
      changed(
        await this.db
          .prepare(
            'UPDATE planner_rota_exceptions SET mode=?,person_id=?,note=?,revision=revision+1 WHERE household_id=? AND rota_item_id=? AND occurrence_date=? AND revision=?'
          )
          .bind(mode, personId, note, context.householdId, item.id, input.date, input.revision)
          .run()
      );
    }
    return this.schedule(context, { date: input.date });
  }
}
