import { z } from 'zod';
import { householdSearchTypes, type HouseholdSearchResult, type RequestContext } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';
import type { HouseholdService } from './householdService';
import type { PeopleService } from './peopleService';
import type { HomeRegistryService } from './homeRegistryService';
import type { RotaService } from './rotaService';
import type { PlannerService } from './planner';

export const householdSearchSchema = z
  .object({
    query: z.string().trim().min(1).max(160),
    types: z.array(z.enum(householdSearchTypes)).max(householdSearchTypes.length).optional(),
    limit: z.number().int().min(1).max(20).optional()
  })
  .strict();
export type HouseholdSearchInput = z.infer<typeof householdSearchSchema>;

function scoreText(query: string, value: string | null | undefined): number {
  if (!value) return 0;
  const q = query.toLocaleLowerCase();
  const text = value.toLocaleLowerCase();
  if (text === q) return 100;
  if (text.startsWith(q)) return 80;
  if (text.includes(q)) return 60;
  return 0;
}

function scoreFields(query: string, fields: Array<string | null | undefined>): number {
  const text = fields.filter(Boolean).join(' ').toLocaleLowerCase();
  const words = query.toLocaleLowerCase().split(/\s+/);
  return Math.max(
    0,
    ...fields.map((field) => scoreText(query, field)),
    words.length > 1 && words.every((word) => text.includes(word)) ? 40 : 0
  );
}

export class SearchService {
  constructor(
    private readonly repository: CasaRepository,
    private readonly household: HouseholdService,
    private readonly people: PeopleService,
    private readonly home: HomeRegistryService,
    private readonly rota: RotaService,
    private readonly planner?: PlannerService
  ) {}

  async search(
    context: RequestContext,
    raw: HouseholdSearchInput
  ): Promise<HouseholdSearchResult[]> {
    const { query, types, limit = 10 } = householdSearchSchema.parse(raw);
    const allowed = new Set(types?.length ? types : householdSearchTypes);
    const results: HouseholdSearchResult[] = [];
    const add = (result: HouseholdSearchResult) => {
      if (result.score > 0) results.push(result);
    };
    if (allowed.has('household')) {
      const household = await this.household.get(context);
      add({
        type: 'household',
        id: household.id,
        title: household.name,
        subtitle: 'Household',
        score: scoreText(query, household.name)
      });
    }
    if (allowed.has('person')) {
      for (const person of await this.people.list(context)) {
        add({
          type: 'person',
          id: person.id,
          title: person.displayName,
          subtitle: 'Person',
          score: scoreText(query, person.displayName)
        });
      }
    }
    if (allowed.has('calendar-event')) {
      for (const event of await this.repository.searchEvents(context.householdId, query, limit)) {
        add({
          type: 'calendar-event',
          id: event.id,
          title: event.title,
          subtitle: event.startsAt.toISOString(),
          score: Math.max(
            scoreText(query, event.title),
            Math.max(0, scoreText(query, event.note) - 15)
          )
        });
      }
    }
    if (allowed.has('rota-item')) {
      for (const item of await this.rota.list(context, {})) {
        const names = item.people.map((person) => person.displayName);
        add({
          type: 'rota-item',
          id: item.id,
          title: item.title,
          subtitle: names.join(', ') || 'Rota responsibility',
          score: scoreFields(query, [item.title, ...names])
        });
      }
    }
    if (allowed.has('home-profile') || allowed.has('service') || allowed.has('document')) {
      const registry = await this.home.get(context);
      const profile = registry.profile;
      if (profile && allowed.has('home-profile')) {
        // Only labels and provider names are searchable here; no reference numbers in result summaries.
        add({
          type: 'home-profile',
          id: context.householdId,
          title: 'Property',
          subtitle: 'Home, council tax, mortgage and insurance',
          score: scoreFields(query, [
            'Property',
            'Home',
            'Council tax',
            'Mortgage',
            'Insurance',
            profile.localAuthority,
            profile.mortgageLender,
            profile.insuranceProvider
          ])
        });
      }
      if (allowed.has('service')) {
        for (const service of registry.services) {
          add({
            type: 'service',
            id: service.id,
            title: service.provider,
            subtitle: [service.category, service.contractName].filter(Boolean).join(' · '),
            score: scoreFields(query, [service.provider, service.category, service.contractName])
          });
        }
      }
      if (allowed.has('document')) {
        for (const doc of registry.documents) {
          add({
            type: 'document',
            id: doc.id,
            title: doc.title,
            subtitle: doc.documentType,
            score: Math.max(
              scoreFields(query, [doc.title, doc.documentType, ...doc.tags]),
              Math.max(0, scoreText(query, doc.notes) - 20)
            )
          });
        }
      }
    }
    if (this.planner) {
      if (allowed.has('task') || allowed.has('shopping') || allowed.has('maintenance')) {
        const { items } = await this.planner.listTasks(context, { query, limit: 20 });
        for (const task of items) {
          if (!allowed.has(task.kind)) continue;
          add({
            type: task.kind,
            id: task.id,
            title: task.title,
            subtitle: task.status === 'done' ? 'Completed' : task.dueDate,
            score: scoreText(query, task.title)
          });
        }
      }
      if (allowed.has('plan') || allowed.has('asset')) {
        const { items } = await this.planner.listGroups(context, { query, limit: 20 });
        for (const group of items) {
          if (!allowed.has(group.kind)) continue;
          add({
            type: group.kind,
            id: group.id,
            title: group.title,
            subtitle: group.category,
            score: scoreText(query, group.title)
          });
        }
      }
    }
    return results
      .sort(
        (a, b) => b.score - a.score || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
      )
      .slice(0, limit);
  }
}
