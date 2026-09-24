import type { CalendarEventDto, RequestContext } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';
import { PeopleService } from './peopleService';
import {
  calendarCreateSchema,
  calendarDeleteSchema,
  calendarGetSchema,
  calendarListSchema,
  calendarUpdateSchema
} from './schemas';
import { CasaError } from '../errors';

function toDto(
  event: NonNullable<Awaited<ReturnType<CasaRepository['eventById']>>>
): CalendarEventDto {
  return {
    id: event.id,
    title: event.title,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt.toISOString(),
    allDay: event.allDay,
    note: event.note,
    people: event.people.map((person) => ({
      id: person.id,
      displayName: person.displayName,
      color: person.color,
      linkedUserId: person.linkedUserId
    })),
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString()
  };
}

export class CalendarService {
  private readonly people: PeopleService;

  constructor(private readonly repository: CasaRepository) {
    this.people = new PeopleService(repository);
  }

  async list(context: RequestContext, raw: unknown) {
    const input = calendarListSchema.parse(raw);
    return (
      await this.repository.listEvents(
        context.householdId,
        new Date(input.from),
        new Date(input.to)
      )
    ).map((event) => toDto(event));
  }

  async get(context: RequestContext, raw: unknown) {
    const input = calendarGetSchema.parse(raw);
    const event = await this.repository.eventById(context.householdId, input.eventId);
    if (!event) throw new CasaError('not-found', 'Event not found.');
    return toDto(event);
  }

  async create(context: RequestContext, raw: unknown) {
    const input = calendarCreateSchema.parse(raw);
    const personIds = await this.people.assertPeopleBelongToHousehold(context, input.personIds);
    const start = new Date(input.startsAt);
    const end = input.endsAt
      ? new Date(input.endsAt)
      : new Date(start.getTime() + (input.allDay ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000));
    if (end <= start) throw new CasaError('invalid', 'End must be after start.');
    const event = await this.repository.createEvent({
      id: crypto.randomUUID(),
      householdId: context.householdId,
      title: input.title,
      startsAt: start,
      endsAt: end,
      allDay: input.allDay,
      note: input.note,
      createdByUserId: context.userId,
      personIds,
      now: new Date()
    });
    if (!event) throw new CasaError('invalid', 'Could not create event.');
    return toDto(event);
  }

  async update(context: RequestContext, raw: unknown) {
    const input = calendarUpdateSchema.parse(raw);
    const existing = await this.repository.eventById(context.householdId, input.eventId);
    if (!existing) throw new CasaError('not-found', 'Event not found.');
    const personIds = input.personIds
      ? await this.people.assertPeopleBelongToHousehold(context, input.personIds)
      : undefined;
    const start = input.startsAt ? new Date(input.startsAt) : existing.startsAt;
    const end = input.endsAt ? new Date(input.endsAt) : existing.endsAt;
    if (end <= start) throw new CasaError('invalid', 'End must be after start.');
    const event = await this.repository.updateEvent({
      householdId: context.householdId,
      eventId: input.eventId,
      title: input.title,
      startsAt: input.startsAt ? start : undefined,
      endsAt: input.endsAt ? end : undefined,
      allDay: input.allDay,
      note: input.note,
      personIds,
      now: new Date()
    });
    if (!event) throw new CasaError('not-found', 'Event not found.');
    return toDto(event);
  }

  async delete(context: RequestContext, raw: unknown) {
    const input = calendarDeleteSchema.parse(raw);
    const event = await this.repository.deleteEvent(context.householdId, input.eventId);
    if (!event) throw new CasaError('not-found', 'Event not found.');
    return toDto(event);
  }
}
