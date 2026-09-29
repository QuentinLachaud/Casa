import { and, asc, desc, eq, gte, inArray, like, lt, or } from 'drizzle-orm';
import type { CasaDb } from '../db';
import {
  calendarEventPeople,
  calendarEvents,
  casaConversationTurns,
  casaToolAudit,
  householdInvites,
  householdMemberships,
  households,
  people,
  rotaItemPeople,
  rotaItems
} from '../db/schema';
import type { HouseholdRole } from '../domain';

export class CasaRepository {
  constructor(private readonly db: CasaDb) {}

  async membershipForUser(userId: string) {
    const rows = await this.db
      .select({
        householdId: householdMemberships.householdId,
        role: householdMemberships.role,
        name: households.name,
        timezone: households.timezone,
        locale: households.locale
      })
      .from(householdMemberships)
      .innerJoin(households, eq(households.id, householdMemberships.householdId))
      .where(eq(householdMemberships.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  }

  async createHousehold(input: {
    id: string;
    name: string;
    timezone: string;
    locale: string;
    userId: string;
    personId: string;
    displayName: string;
    color: string;
    now: Date;
  }) {
    await this.db.insert(households).values({
      id: input.id,
      name: input.name,
      timezone: input.timezone,
      locale: input.locale,
      createdAt: input.now,
      updatedAt: input.now
    });
    await this.db.insert(householdMemberships).values({
      householdId: input.id,
      userId: input.userId,
      role: 'owner',
      createdAt: input.now
    });
    await this.db.insert(people).values({
      id: input.personId,
      householdId: input.id,
      linkedUserId: input.userId,
      displayName: input.displayName,
      color: input.color,
      createdAt: input.now,
      updatedAt: input.now
    });
  }

  async getHousehold(householdId: string) {
    return (
      (await this.db.select().from(households).where(eq(households.id, householdId)).limit(1))[0] ??
      null
    );
  }

  async listPeople(householdId: string) {
    return this.db
      .select()
      .from(people)
      .where(eq(people.householdId, householdId))
      .orderBy(asc(people.createdAt));
  }

  async personById(householdId: string, personId: string) {
    return (
      (
        await this.db
          .select()
          .from(people)
          .where(and(eq(people.householdId, householdId), eq(people.id, personId)))
          .limit(1)
      )[0] ?? null
    );
  }

  async createPerson(input: {
    id: string;
    householdId: string;
    linkedUserId?: string | null;
    displayName: string;
    color: string;
    now: Date;
  }) {
    await this.db.insert(people).values({
      id: input.id,
      householdId: input.householdId,
      linkedUserId: input.linkedUserId ?? null,
      displayName: input.displayName,
      color: input.color,
      createdAt: input.now,
      updatedAt: input.now
    });
    return this.personById(input.householdId, input.id);
  }

  async createInvite(input: {
    id: string;
    householdId: string;
    tokenHash: string;
    intendedEmail?: string | null;
    expiresAt: Date;
    createdByUserId: string;
    now: Date;
  }) {
    await this.db.insert(householdInvites).values({
      id: input.id,
      householdId: input.householdId,
      tokenHash: input.tokenHash,
      intendedEmail: input.intendedEmail ?? null,
      expiresAt: input.expiresAt,
      usedAt: null,
      role: 'adult',
      createdByUserId: input.createdByUserId,
      createdAt: input.now
    });
  }

  async inviteByHash(tokenHash: string) {
    return (
      (
        await this.db
          .select()
          .from(householdInvites)
          .where(eq(householdInvites.tokenHash, tokenHash))
          .limit(1)
      )[0] ?? null
    );
  }

  async acceptInvite(input: {
    inviteId: string;
    householdId: string;
    userId: string;
    role: HouseholdRole;
    now: Date;
  }) {
    await this.db
      .update(householdInvites)
      .set({ usedAt: input.now })
      .where(
        and(
          eq(householdInvites.id, input.inviteId),
          eq(householdInvites.householdId, input.householdId)
        )
      );
    await this.db
      .insert(householdMemberships)
      .values({
        householdId: input.householdId,
        userId: input.userId,
        role: input.role,
        createdAt: input.now
      })
      .onConflictDoNothing();
  }

  async eventById(householdId: string, eventId: string) {
    const event = (
      await this.db
        .select()
        .from(calendarEvents)
        .where(and(eq(calendarEvents.householdId, householdId), eq(calendarEvents.id, eventId)))
        .limit(1)
    )[0];
    if (!event) return null;
    const tagged = await this.db
      .select({ person: people })
      .from(calendarEventPeople)
      .innerJoin(people, eq(people.id, calendarEventPeople.personId))
      .where(and(eq(calendarEventPeople.eventId, eventId), eq(people.householdId, householdId)));
    return { ...event, people: tagged.map((row) => row.person) };
  }

  async listEvents(householdId: string, from: Date, to: Date) {
    const events = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.householdId, householdId),
          gte(calendarEvents.startsAt, from),
          lt(calendarEvents.startsAt, to)
        )
      )
      .orderBy(asc(calendarEvents.startsAt));
    if (!events.length) return [];
    const ids = events.map((event) => event.id);
    const tagged = await this.db
      .select({ eventId: calendarEventPeople.eventId, person: people })
      .from(calendarEventPeople)
      .innerJoin(people, eq(people.id, calendarEventPeople.personId))
      .where(and(inArray(calendarEventPeople.eventId, ids), eq(people.householdId, householdId)));
    return events.map((event) => ({
      ...event,
      people: tagged.filter((row) => row.eventId === event.id).map((row) => row.person)
    }));
  }

  async searchEvents(householdId: string, query: string, limit: number) {
    const pattern = `%${query}%`;
    const events = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.householdId, householdId),
          or(like(calendarEvents.title, pattern), like(calendarEvents.note, pattern))
        )
      )
      .orderBy(desc(calendarEvents.startsAt))
      .limit(limit);
    if (!events.length) return [];
    const ids = events.map((event) => event.id);
    const tagged = await this.db
      .select({ eventId: calendarEventPeople.eventId, person: people })
      .from(calendarEventPeople)
      .innerJoin(people, eq(people.id, calendarEventPeople.personId))
      .where(and(inArray(calendarEventPeople.eventId, ids), eq(people.householdId, householdId)));
    return events.map((event) => ({
      ...event,
      people: tagged.filter((row) => row.eventId === event.id).map((row) => row.person)
    }));
  }

  async rotaItemById(householdId: string, rotaItemId: string) {
    const item = (
      await this.db
        .select()
        .from(rotaItems)
        .where(and(eq(rotaItems.householdId, householdId), eq(rotaItems.id, rotaItemId)))
        .limit(1)
    )[0];
    if (!item) return null;
    const assigned = await this.db
      .select({ person: people })
      .from(rotaItemPeople)
      .innerJoin(people, eq(people.id, rotaItemPeople.personId))
      .where(and(eq(rotaItemPeople.rotaItemId, rotaItemId), eq(people.householdId, householdId)));
    return { ...item, people: assigned.map((row) => row.person) };
  }

  async listRotaItems(householdId: string) {
    const items = await this.db
      .select()
      .from(rotaItems)
      .where(eq(rotaItems.householdId, householdId))
      .orderBy(asc(rotaItems.startMinute), asc(rotaItems.title));
    if (!items.length) return [];
    const ids = items.map((item) => item.id);
    const assigned = await this.db
      .select({ rotaItemId: rotaItemPeople.rotaItemId, person: people })
      .from(rotaItemPeople)
      .innerJoin(people, eq(people.id, rotaItemPeople.personId))
      .where(and(inArray(rotaItemPeople.rotaItemId, ids), eq(people.householdId, householdId)));
    return items.map((item) => ({
      ...item,
      people: assigned.filter((row) => row.rotaItemId === item.id).map((row) => row.person)
    }));
  }

  async createRotaItem(input: {
    id: string;
    householdId: string;
    title: string;
    startMinute: number;
    durationMinutes: number;
    color: string;
    weekdaysJson: string;
    createdByUserId: string;
    personIds: string[];
    now: Date;
  }) {
    await this.db.insert(rotaItems).values({
      id: input.id,
      householdId: input.householdId,
      title: input.title,
      startMinute: input.startMinute,
      durationMinutes: input.durationMinutes,
      color: input.color,
      weekdaysJson: input.weekdaysJson,
      createdByUserId: input.createdByUserId,
      createdAt: input.now,
      updatedAt: input.now
    });
    await this.db
      .insert(rotaItemPeople)
      .values(input.personIds.map((personId) => ({ rotaItemId: input.id, personId })));
    return this.rotaItemById(input.householdId, input.id);
  }

  async updateRotaItem(input: {
    householdId: string;
    rotaItemId: string;
    title?: string;
    startMinute?: number;
    durationMinutes?: number;
    color?: string;
    weekdaysJson?: string;
    personIds?: string[];
    now: Date;
  }) {
    const changes: Partial<typeof rotaItems.$inferInsert> = { updatedAt: input.now };
    if (input.title !== undefined) changes.title = input.title;
    if (input.startMinute !== undefined) changes.startMinute = input.startMinute;
    if (input.durationMinutes !== undefined) changes.durationMinutes = input.durationMinutes;
    if (input.color !== undefined) changes.color = input.color;
    if (input.weekdaysJson !== undefined) changes.weekdaysJson = input.weekdaysJson;
    await this.db
      .update(rotaItems)
      .set(changes)
      .where(and(eq(rotaItems.householdId, input.householdId), eq(rotaItems.id, input.rotaItemId)));
    if (input.personIds !== undefined) {
      await this.db.delete(rotaItemPeople).where(eq(rotaItemPeople.rotaItemId, input.rotaItemId));
      await this.db
        .insert(rotaItemPeople)
        .values(input.personIds.map((personId) => ({ rotaItemId: input.rotaItemId, personId })));
    }
    return this.rotaItemById(input.householdId, input.rotaItemId);
  }

  async deleteRotaItem(householdId: string, rotaItemId: string) {
    const existing = await this.rotaItemById(householdId, rotaItemId);
    if (!existing) return null;
    await this.db
      .delete(rotaItems)
      .where(and(eq(rotaItems.householdId, householdId), eq(rotaItems.id, rotaItemId)));
    return existing;
  }

  async appendConversationTurn(input: {
    id: string;
    householdId: string;
    userId: string;
    role: 'user' | 'assistant';
    content: string;
    createdAt: Date;
  }) {
    await this.db.insert(casaConversationTurns).values(input);
  }

  async recentConversationTurns(householdId: string, userId: string, limit: number) {
    const rows = await this.db
      .select()
      .from(casaConversationTurns)
      .where(
        and(
          eq(casaConversationTurns.householdId, householdId),
          eq(casaConversationTurns.userId, userId)
        )
      )
      .orderBy(desc(casaConversationTurns.createdAt))
      .limit(limit);
    return rows.reverse();
  }

  async recordToolAudit(input: {
    id: string;
    householdId: string;
    userId: string;
    requestId: string;
    source: 'assistant' | 'mcp' | 'api' | 'system';
    toolName: string;
    status: 'success' | 'error';
    errorName?: string | null;
    durationMs: number;
    createdAt: Date;
  }) {
    await this.db.insert(casaToolAudit).values({ ...input, errorName: input.errorName ?? null });
  }

  async createEvent(input: {
    id: string;
    householdId: string;
    title: string;
    startsAt: Date;
    endsAt: Date;
    allDay: boolean;
    note?: string | null;
    createdByUserId: string;
    personIds: string[];
    now: Date;
  }) {
    await this.db.insert(calendarEvents).values({
      id: input.id,
      householdId: input.householdId,
      title: input.title,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      allDay: input.allDay,
      note: input.note ?? null,
      createdByUserId: input.createdByUserId,
      createdAt: input.now,
      updatedAt: input.now
    });
    if (input.personIds.length) {
      await this.db
        .insert(calendarEventPeople)
        .values(input.personIds.map((personId) => ({ eventId: input.id, personId })));
    }
    return this.eventById(input.householdId, input.id);
  }

  async updateEvent(input: {
    householdId: string;
    eventId: string;
    title?: string;
    startsAt?: Date;
    endsAt?: Date;
    allDay?: boolean;
    note?: string | null;
    personIds?: string[];
    now: Date;
  }) {
    const changes: Partial<typeof calendarEvents.$inferInsert> = { updatedAt: input.now };
    if (input.title !== undefined) changes.title = input.title;
    if (input.startsAt !== undefined) changes.startsAt = input.startsAt;
    if (input.endsAt !== undefined) changes.endsAt = input.endsAt;
    if (input.allDay !== undefined) changes.allDay = input.allDay;
    if (input.note !== undefined) changes.note = input.note;
    await this.db
      .update(calendarEvents)
      .set(changes)
      .where(
        and(eq(calendarEvents.householdId, input.householdId), eq(calendarEvents.id, input.eventId))
      );
    if (input.personIds) {
      await this.db
        .delete(calendarEventPeople)
        .where(eq(calendarEventPeople.eventId, input.eventId));
      if (input.personIds.length) {
        await this.db
          .insert(calendarEventPeople)
          .values(input.personIds.map((personId) => ({ eventId: input.eventId, personId })));
      }
    }
    return this.eventById(input.householdId, input.eventId);
  }

  async deleteEvent(householdId: string, eventId: string) {
    const existing = await this.eventById(householdId, eventId);
    if (!existing) return null;
    await this.db
      .delete(calendarEvents)
      .where(and(eq(calendarEvents.householdId, householdId), eq(calendarEvents.id, eventId)));
    return existing;
  }
}
