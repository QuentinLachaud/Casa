import { z } from 'zod';

export const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Use a six-digit hex color');

export const householdCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  displayName: z.string().trim().min(1).max(80),
  color: colorSchema,
  timezone: z.string().trim().min(1).max(100),
  locale: z.string().trim().min(2).max(35)
});

export const personCreateSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  color: colorSchema
});

const isoDate = z.string().datetime({ offset: true });

export const calendarCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    startsAt: isoDate,
    endsAt: isoDate.optional(),
    allDay: z.boolean().default(false),
    note: z.string().trim().max(1000).nullable().optional(),
    personIds: z.array(z.string().uuid()).max(20).default([])
  })
  .superRefine((value, ctx) => {
    if (value.endsAt && new Date(value.endsAt) <= new Date(value.startsAt)) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'End must be after start' });
    }
  });

export const calendarUpdateSchema = z
  .object({
    eventId: z.string().uuid(),
    title: z.string().trim().min(1).max(160).optional(),
    startsAt: isoDate.optional(),
    endsAt: isoDate.optional(),
    allDay: z.boolean().optional(),
    note: z.string().trim().max(1000).nullable().optional(),
    personIds: z.array(z.string().uuid()).max(20).optional()
  })
  .refine(
    (value) =>
      value.title !== undefined ||
      value.startsAt !== undefined ||
      value.endsAt !== undefined ||
      value.allDay !== undefined ||
      value.note !== undefined ||
      value.personIds !== undefined,
    'At least one field must change'
  );

export const calendarListSchema = z
  .object({
    from: isoDate,
    to: isoDate
  })
  .refine((value) => new Date(value.to) > new Date(value.from), {
    path: ['to'],
    message: 'Range end must be after start'
  });

export const calendarGetSchema = z.object({ eventId: z.string().uuid() });
export const calendarDeleteSchema = z.object({ eventId: z.string().uuid() });

export const inviteCreateSchema = z.object({
  intendedEmail: z.string().email().nullable().optional()
});

export const inviteAcceptSchema = z.object({ token: z.string().min(32).max(256) });
