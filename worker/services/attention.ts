import { z } from 'zod';
import type { HomeRegistryService } from './homeRegistryService';

export const attentionItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  target: z.enum(['property', 'services', 'documents']),
  kind: z.enum(['renewal', 'expiry', 'fixed-end']),
  date: z.string(),
  daysUntil: z.number().int()
});
export const attentionOutputSchema = z.object({
  asOf: z.string(),
  total: z.number().int(),
  items: z.array(attentionItemSchema)
});
export type AttentionItem = z.infer<typeof attentionItemSchema>;
export type HouseholdAttention = z.infer<typeof attentionOutputSchema>;
type Registry = Awaited<ReturnType<HomeRegistryService['get']>>;
const DAY_MS = 86400000;

function dayNumber(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  return parsed.getTime() / DAY_MS;
}

export function buildHouseholdAttention(
  registry: Registry,
  timezone: string,
  now = new Date(),
  limit = 100
): HouseholdAttention {
  const local = new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const part = (type: string) => local.find((value) => value.type === type)?.value;
  const asOf = `${part('year')}-${part('month')}-${part('day')}`;
  const today = dayNumber(asOf);
  if (today === null) throw new Error('Could not resolve household date');
  const items: AttentionItem[] = [];
  const add = (
    id: string,
    title: string,
    target: AttentionItem['target'],
    kind: AttentionItem['kind'],
    date: string | null
  ) => {
    if (!date) return;
    const due = dayNumber(date);
    if (due === null) return;
    const daysUntil = due - today;
    if (daysUntil <= 30) items.push({ id, title, target, kind, date, daysUntil });
  };
  const p = registry.profile;
  if (p) {
    add(
      'property:insurance',
      'Home insurance renewal',
      'property',
      'renewal',
      p.insuranceRenewalDate
    );
    add(
      'property:mortgage-fixed',
      'Mortgage fixed period ends',
      'property',
      'fixed-end',
      p.mortgageFixedEnd
    );
    add('property:mortgage-term', 'Mortgage term ends', 'property', 'expiry', p.mortgageTermEnd);
  }
  for (const service of registry.services)
    add(
      `service:${service.id}`,
      `${service.provider} renewal`,
      'services',
      'renewal',
      service.renewalDate
    );
  for (const doc of registry.documents)
    add(`document:${doc.id}`, doc.title, 'documents', 'expiry', doc.expiryDate);
  items.sort(
    (a, b) =>
      a.daysUntil - b.daysUntil || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
  );
  return { asOf, total: items.length, items: items.slice(0, limit) };
}
