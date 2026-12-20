import { describe, expect, it } from 'vitest';
import {
  localDay,
  nextRepeatDate,
  plannerDate,
  taskCreateSchema,
  weekday
} from '../../shared/planner';
import { buildPlannerCosts } from '../../worker/services/plannerCosts';
import type { HomeRegistryService } from '../../worker/services/homeRegistryService';

type Registry = Awaited<ReturnType<HomeRegistryService['get']>>;
describe('planner rules', () => {
  it('uses household dates and anchored recurrence across boundaries', () => {
    expect(localDay('Europe/London', new Date('2026-06-30T23:30:00Z'))).toBe('2026-07-01');
    expect(nextRepeatDate('2026-12-01', '2026-12-20', 'daily')).toBe('2026-12-21');
    expect(nextRepeatDate('2026-12-01', '2026-12-20', 'weekly')).toBe('2026-12-22');
    expect(nextRepeatDate('2026-12-31', '2026-12-31', 'daily')).toBe('2027-01-01');
    expect(weekday('2026-12-21')).toBe(0);
    expect(plannerDate.safeParse('2026-02-29').success).toBe(false);
    expect(plannerDate.safeParse('2028-02-29').success).toBe(true);
    expect(taskCreateSchema.safeParse({ kind: 'task', title: ' ' }).success).toBe(false);
    expect(
      taskCreateSchema.safeParse({ kind: 'maintenance', title: 'Service', costPence: -1 }).success
    ).toBe(false);
    expect(
      taskCreateSchema.safeParse({ kind: 'task', title: 'Test', householdId: 'other' }).success
    ).toBe(false);
  });
  it('annualises known frequencies in integer pence and excludes unknown amounts', () => {
    const registry = {
      profile: {
        mortgagePaymentPence: 100000,
        mortgageBalancePence: 30000000,
        mortgageFixedEnd: null,
        mortgageAccountRef: 'private',
        councilTaxAmountPence: 200000,
        councilTaxFrequency: 'annual',
        insurancePremiumPence: 60000,
        insuranceFrequency: 'annual',
        insuranceRenewalDate: '2027-02-01'
      },
      services: [
        {
          id: 'q',
          category: 'Energy',
          provider: 'Provider',
          amountPence: 15000,
          frequency: 'quarterly',
          renewalDate: null
        },
        {
          id: 'm',
          category: 'Internet',
          provider: 'ISP',
          amountPence: 3333,
          frequency: 'monthly',
          renewalDate: null
        },
        {
          id: 'u',
          category: 'Other',
          provider: 'Unknown',
          amountPence: 9999,
          frequency: 'unknown',
          renewalDate: null
        },
        {
          id: 'n',
          category: 'Other',
          provider: 'Missing',
          amountPence: null,
          frequency: 'monthly',
          renewalDate: null
        },
        {
          id: 'z',
          category: 'Other',
          provider: 'Zero',
          amountPence: 0,
          frequency: 'monthly',
          renewalDate: null
        }
      ],
      documents: []
    } as unknown as Registry;
    const result = buildPlannerCosts(registry);
    expect(result.annualPence).toBe(1559996);
    expect(result.monthlyPence).toBe(130000);
    expect(result.excluded).toBe(2);
    expect(result.entries.find((entry) => entry.id === 'z')?.annualPence).toBe(0);
    expect(JSON.stringify(result)).not.toContain('private');
    expect(buildPlannerCosts({ profile: null, services: [], documents: [] }).annualPence).toBe(0);
  });
});
