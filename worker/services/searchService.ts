import type { HouseholdSearchResult, RequestContext } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';
import type { HouseholdService } from './householdService';
import type { PeopleService } from './peopleService';

export interface HouseholdSearchInput {
  query: string;
  types?: Array<'household' | 'person' | 'calendar-event'>;
  limit?: number;
}

function scoreText(query: string, value: string | null | undefined): number {
  if (!value) return 0;
  const q = query.toLocaleLowerCase();
  const text = value.toLocaleLowerCase();
  if (text === q) return 100;
  if (text.startsWith(q)) return 80;
  if (text.includes(q)) return 60;
  return 0;
}

export class SearchService {
  constructor(
    private readonly repository: CasaRepository,
    private readonly household: HouseholdService,
    private readonly people: PeopleService
  ) {}

  async search(
    context: RequestContext,
    raw: HouseholdSearchInput
  ): Promise<HouseholdSearchResult[]> {
    const query = raw.query.trim();
    const limit = Math.min(Math.max(raw.limit ?? 10, 1), 20);
    const allowed = new Set(
      raw.types?.length ? raw.types : ['household', 'person', 'calendar-event']
    );
    const results: HouseholdSearchResult[] = [];

    if (allowed.has('household')) {
      const household = await this.household.get(context);
      const score = scoreText(query, household.name);
      if (score)
        results.push({
          type: 'household',
          id: household.id,
          title: household.name,
          subtitle: 'Household',
          score
        });
    }

    if (allowed.has('person')) {
      const people = await this.people.list(context);
      for (const person of people) {
        const score = scoreText(query, person.displayName);
        if (score)
          results.push({
            type: 'person',
            id: person.id,
            title: person.displayName,
            subtitle: 'Person',
            score
          });
      }
    }

    if (allowed.has('calendar-event')) {
      const events = await this.repository.searchEvents(context.householdId, query, limit);
      for (const event of events) {
        const score = Math.max(
          scoreText(query, event.title),
          Math.max(0, scoreText(query, event.note) - 15)
        );
        results.push({
          type: 'calendar-event',
          id: event.id,
          title: event.title,
          subtitle: event.startsAt.toISOString(),
          score
        });
      }
    }

    return results
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
      .slice(0, limit);
  }
}
