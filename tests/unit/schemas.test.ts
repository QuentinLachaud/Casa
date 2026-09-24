import { describe, expect, it } from 'vitest';
import {
  calendarCreateSchema,
  householdCreateSchema,
  personCreateSchema
} from '../../worker/services/schemas';

describe('trust-boundary schemas', () => {
  it('accepts valid household and person data', () => {
    expect(
      householdCreateSchema.safeParse({
        name: 'Home',
        displayName: 'Q',
        color: '#5B7CFA',
        timezone: 'Europe/London',
        locale: 'en-GB'
      }).success
    ).toBe(true);
    expect(personCreateSchema.safeParse({ displayName: 'Luca', color: '#4D9F82' }).success).toBe(
      true
    );
  });

  it('rejects invalid colors and calendar ranges', () => {
    expect(personCreateSchema.safeParse({ displayName: 'Luca', color: 'green' }).success).toBe(
      false
    );
    expect(
      calendarCreateSchema.safeParse({
        title: 'Bad',
        startsAt: '2026-10-01T10:00:00.000Z',
        endsAt: '2026-10-01T09:00:00.000Z',
        allDay: false,
        personIds: []
      }).success
    ).toBe(false);
  });
});
