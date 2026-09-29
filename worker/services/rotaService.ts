import type { RequestContext, RotaItemDto } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';
import { CasaError } from '../errors';
import { PeopleService } from './peopleService';
import {
  rotaCreateSchema,
  rotaDeleteSchema,
  rotaGetSchema,
  rotaListSchema,
  rotaUpdateSchema
} from './schemas';

type StoredRota = NonNullable<Awaited<ReturnType<CasaRepository['rotaItemById']>>>;

function parseWeekdays(value: string): number[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.every((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    ) {
      return parsed as number[];
    }
  } catch {
    // Corrupt persisted recurrence should not leak an internal parsing error.
  }
  throw new CasaError('invalid', 'Rota recurrence is invalid.');
}

function toDto(item: StoredRota): RotaItemDto {
  return {
    id: item.id,
    title: item.title,
    startMinute: item.startMinute,
    durationMinutes: item.durationMinutes,
    color: item.color,
    weekdays: parseWeekdays(item.weekdaysJson),
    people: item.people.map((person) => ({
      id: person.id,
      displayName: person.displayName,
      color: person.color,
      linkedUserId: person.linkedUserId
    })),
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString()
  };
}

export class RotaService {
  private readonly people: PeopleService;

  constructor(private readonly repository: CasaRepository) {
    this.people = new PeopleService(repository);
  }

  async list(context: RequestContext, raw: unknown) {
    rotaListSchema.parse(raw);
    return (await this.repository.listRotaItems(context.householdId)).map((item) => toDto(item));
  }

  async get(context: RequestContext, raw: unknown) {
    const input = rotaGetSchema.parse(raw);
    const item = await this.repository.rotaItemById(context.householdId, input.rotaItemId);
    if (!item) throw new CasaError('not-found', 'Rota item not found.');
    return toDto(item);
  }

  async create(context: RequestContext, raw: unknown) {
    const input = rotaCreateSchema.parse(raw);
    const personIds = await this.people.assertPeopleBelongToHousehold(context, input.personIds);
    const item = await this.repository.createRotaItem({
      id: crypto.randomUUID(),
      householdId: context.householdId,
      title: input.title,
      startMinute: input.startMinute,
      durationMinutes: input.durationMinutes,
      color: input.color,
      weekdaysJson: JSON.stringify([...input.weekdays].sort((a, b) => a - b)),
      createdByUserId: context.userId,
      personIds,
      now: new Date()
    });
    if (!item) throw new CasaError('invalid', 'Could not create rota item.');
    return toDto(item);
  }

  async update(context: RequestContext, raw: unknown) {
    const input = rotaUpdateSchema.parse(raw);
    const existing = await this.repository.rotaItemById(context.householdId, input.rotaItemId);
    if (!existing) throw new CasaError('not-found', 'Rota item not found.');
    const personIds =
      input.personIds !== undefined
        ? await this.people.assertPeopleBelongToHousehold(context, input.personIds)
        : undefined;
    const item = await this.repository.updateRotaItem({
      householdId: context.householdId,
      rotaItemId: input.rotaItemId,
      title: input.title,
      startMinute: input.startMinute,
      durationMinutes: input.durationMinutes,
      color: input.color,
      weekdaysJson:
        input.weekdays === undefined
          ? undefined
          : JSON.stringify([...input.weekdays].sort((a, b) => a - b)),
      personIds,
      now: new Date()
    });
    if (!item) throw new CasaError('not-found', 'Rota item not found.');
    return toDto(item);
  }

  async delete(context: RequestContext, raw: unknown) {
    const input = rotaDeleteSchema.parse(raw);
    const item = await this.repository.deleteRotaItem(context.householdId, input.rotaItemId);
    if (!item) throw new CasaError('not-found', 'Rota item not found.');
    return toDto(item);
  }
}
