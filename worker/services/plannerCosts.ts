import type { HomeRegistryService } from './homeRegistryService';
import type { PlannerCosts } from '../../shared/planner';

type Registry = Awaited<ReturnType<HomeRegistryService['get']>>;

export function buildPlannerCosts(registry: Registry): PlannerCosts {
  const entries: PlannerCosts['entries'] = [];
  const add = (
    id: string,
    title: string,
    amount: unknown,
    frequency: unknown,
    renewalDate: string | null
  ) => {
    const amountPence =
      typeof amount === 'number' &&
      Number.isSafeInteger(amount) &&
      amount >= 0 &&
      amount <= 1000000000
        ? amount
        : null;
    const f = typeof frequency === 'string' ? frequency.toLowerCase().trim() : null;
    const multiplier = f === 'monthly' ? 12 : f === 'quarterly' ? 4 : f === 'annual' ? 1 : null;
    entries.push({
      id,
      title,
      amountPence,
      frequency: f,
      annualPence: amountPence !== null && multiplier !== null ? amountPence * multiplier : null,
      renewalDate
    });
  };
  const p = registry.profile;
  if (p) {
    add('mortgage', 'Mortgage', p.mortgagePaymentPence, 'monthly', p.mortgageFixedEnd);
    add('council', 'Council tax', p.councilTaxAmountPence, p.councilTaxFrequency, null);
    add(
      'insurance',
      'Home insurance',
      p.insurancePremiumPence,
      p.insuranceFrequency,
      p.insuranceRenewalDate
    );
  }
  for (const service of registry.services)
    add(
      service.id,
      service.category + ' · ' + service.provider,
      service.amountPence,
      service.frequency,
      service.renewalDate
    );
  const annualPence = entries.reduce((sum, entry) => sum + (entry.annualPence ?? 0), 0);
  return {
    annualPence,
    monthlyPence: Math.round(annualPence / 12),
    entries: entries.sort((a, b) => (b.annualPence ?? -1) - (a.annualPence ?? -1)),
    excluded: entries.filter((entry) => entry.annualPence === null).length
  };
}
