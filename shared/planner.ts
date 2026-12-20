import { z } from 'zod';

export const plannerDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const time = Date.parse(value + 'T00:00:00Z');
    return (
      Number.isFinite(time) &&
      new Date(time).toISOString().slice(0, 10) === value &&
      value >= '1900-01-01' &&
      value <= '9999-12-31'
    );
  }, 'Use a valid calendar date');
const uuid = z.string().uuid();
const money = z.number().int().min(0).max(1000000000);
const revision = z.number().int().positive();
const title = z.string().trim().min(1).max(160);
const notes = z.string().trim().max(2000).nullable();
export const taskKind = z.enum(['task', 'shopping', 'maintenance']);
export const repeatRule = z.enum(['none', 'daily', 'weekly']);
const taskFields = z
  .object({
    kind: taskKind,
    title,
    notes: notes.optional(),
    assigneeId: uuid.nullable().optional(),
    groupId: uuid.nullable().optional(),
    dueDate: plannerDate.nullable().optional(),
    repeatRule: repeatRule.optional(),
    quantity: z.string().trim().max(40).nullable().optional(),
    costPence: money.nullable().optional()
  })
  .strict();
export const taskCreateSchema = taskFields;
export const taskEditSchema = z
  .object({
    id: uuid,
    revision,
    changes: taskFields.partial().refine((value) => Object.keys(value).length > 0)
  })
  .strict();
export const taskStateSchema = z
  .object({
    id: uuid,
    revision,
    action: z.enum(['complete', 'reopen', 'archive', 'restore'])
  })
  .strict();
export const taskOutput = z.object({
  id: uuid,
  kind: taskKind,
  title,
  notes,
  assigneeId: uuid.nullable(),
  groupId: uuid.nullable(),
  dueDate: plannerDate.nullable(),
  repeatRule,
  quantity: z.string().nullable(),
  costPence: money.nullable(),
  status: z.enum(['open', 'done']),
  archived: z.boolean(),
  lastCompletedAt: z.string().nullable(),
  previousDueDate: plannerDate.nullable(),
  revision
});
export type PlannerTask = z.infer<typeof taskOutput>;
export type TaskCreate = z.infer<typeof taskCreateSchema>;
export type TaskEdit = z.infer<typeof taskEditSchema>;
export type TaskState = z.infer<typeof taskStateSchema>;
const groupFields = z
  .object({
    kind: z.enum(['plan', 'asset']),
    title,
    category: z.string().trim().max(80).nullable().optional(),
    notes: notes.optional(),
    targetDate: plannerDate.nullable().optional(),
    purchaseDate: plannerDate.nullable().optional(),
    warrantyDate: plannerDate.nullable().optional(),
    documentId: uuid.nullable().optional()
  })
  .strict();
export const groupCreateSchema = groupFields;
export const groupEditSchema = z
  .object({
    id: uuid,
    revision,
    changes: groupFields
      .omit({ kind: true })
      .partial()
      .extend({ archived: z.boolean().optional() })
      .refine((value) => Object.keys(value).length > 0)
  })
  .strict();
export const groupOutput = z.object({
  id: uuid,
  kind: z.enum(['plan', 'asset']),
  title,
  category: z.string().nullable(),
  notes,
  targetDate: plannerDate.nullable(),
  purchaseDate: plannerDate.nullable(),
  warrantyDate: plannerDate.nullable(),
  documentId: uuid.nullable(),
  archived: z.boolean(),
  revision
});
export type PlannerGroup = z.infer<typeof groupOutput>;
export type GroupCreate = z.infer<typeof groupCreateSchema>;
export type GroupEdit = z.infer<typeof groupEditSchema>;
export const budgetSchema = z
  .object({ monthlyLimitPence: money.nullable(), revision: z.number().int().min(0) })
  .strict();
export type PlannerBudget = z.infer<typeof budgetSchema>;
export const scheduleQuerySchema = z
  .object({
    date: plannerDate.refine((value) => value > '1900-01-01' && value < '9999-12-31').optional()
  })
  .strict();
export const exceptionSchema = z
  .object({
    rotaItemId: uuid,
    date: plannerDate,
    mode: z.enum(['skip', 'handover', 'reset']),
    personId: uuid.nullable().optional(),
    note: notes.optional(),
    revision: z.number().int().min(0)
  })
  .strict();
export type RotaExceptionInput = z.infer<typeof exceptionSchema>;
export const scheduleRowSchema = z.object({
  rotaItemId: uuid,
  title: z.string(),
  startMinute: z.number(),
  endMinute: z.number(),
  people: z.array(z.object({ id: uuid, displayName: z.string() })),
  mode: z.enum(['normal', 'skip', 'handover']),
  note: notes,
  revision: z.number().int().min(0),
  conflicts: z.array(z.string()),
  occurrenceDate: plannerDate
});
export const scheduleOutput = z.object({ date: plannerDate, rows: z.array(scheduleRowSchema) });
export type PlannerSchedule = z.infer<typeof scheduleOutput>;
export const costOutput = z.object({
  annualPence: z.number().int(),
  monthlyPence: z.number().int(),
  entries: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      amountPence: z.number().int().nullable(),
      frequency: z.string().nullable(),
      annualPence: z.number().int().nullable(),
      renewalDate: z.string().nullable()
    })
  ),
  excluded: z.number().int()
});
export type PlannerCosts = z.infer<typeof costOutput>;
export const plannerOutput = z.object({
  today: plannerDate,
  tasks: z.array(taskOutput),
  groups: z.array(groupOutput),
  budget: budgetSchema,
  truncated: z.boolean()
});
export type PlannerSnapshot = z.infer<typeof plannerOutput>;
export const listQuerySchema = z
  .object({
    query: z.string().trim().max(160).optional(),
    kind: taskKind.optional(),
    includeArchived: z.boolean().optional(),
    limit: z.number().int().min(1).max(100).optional()
  })
  .strict();
export const groupQuerySchema = z
  .object({
    query: z.string().trim().max(160).optional(),
    kind: z.enum(['asset', 'plan']).optional(),
    includeArchived: z.boolean().optional(),
    limit: z.number().int().min(1).max(100).optional()
  })
  .strict();

export function localDay(timezone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return plannerDate.parse(get('year') + '-' + get('month') + '-' + get('day'));
}

const dayMs = 86400000;
export function shiftDate(date: string, days: number) {
  return plannerDate.parse(
    new Date(Date.parse(date + 'T00:00:00Z') + days * dayMs).toISOString().slice(0, 10)
  );
}
export function weekday(date: string) {
  return (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
}
// Keep the original recurrence anchor; missed occurrences collapse into a single overdue task.
export function nextRepeatDate(due: string, today: string, repeat: 'daily' | 'weekly') {
  const period = repeat === 'daily' ? 1 : 7;
  const elapsed = (Date.parse(today + 'T00:00:00Z') - Date.parse(due + 'T00:00:00Z')) / dayMs;
  return shiftDate(due, period * Math.max(1, Math.floor(elapsed / period) + 1));
}
