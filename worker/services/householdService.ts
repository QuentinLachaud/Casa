import { z } from 'zod';
import type { AuthenticatedUser } from '../auth';
import type { RequestContext } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';
import { householdCreateSchema } from './schemas';
import { CasaError } from '../errors';

export class HouseholdService {
  constructor(private readonly repository: CasaRepository) {}

  async contextForUser(user: AuthenticatedUser): Promise<RequestContext | null> {
    const membership = await this.repository.membershipForUser(user.id);
    if (!membership) return null;
    return {
      userId: user.id,
      email: user.email,
      householdId: membership.householdId,
      role: membership.role,
      timezone: membership.timezone,
      locale: membership.locale
    };
  }

  async get(context: RequestContext) {
    const household = await this.repository.getHousehold(context.householdId);
    if (!household) throw new CasaError('not-found', 'Household is unavailable.');
    return {
      id: household.id,
      name: household.name,
      timezone: household.timezone,
      locale: household.locale
    };
  }

  async create(user: AuthenticatedUser, raw: unknown) {
    const input = householdCreateSchema.parse(raw);
    const existing = await this.repository.membershipForUser(user.id);
    if (existing) throw new CasaError('conflict', 'You already belong to a household.');
    const now = new Date();
    const householdId = crypto.randomUUID();
    await this.repository.createHousehold({
      id: householdId,
      name: input.name,
      timezone: input.timezone,
      locale: input.locale,
      userId: user.id,
      personId: crypto.randomUUID(),
      displayName: input.displayName,
      color: input.color,
      now
    });
    return this.getByUser(user);
  }

  async getByUser(user: AuthenticatedUser) {
    const membership = await this.repository.membershipForUser(user.id);
    if (!membership) return null;
    const household = await this.repository.getHousehold(membership.householdId);
    if (!household) throw new CasaError('not-found', 'Household is unavailable.');
    return {
      id: household.id,
      name: household.name,
      timezone: household.timezone,
      role: membership.role,
      locale: membership.locale
    };
  }
}

export const householdResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  timezone: z.string(),
  locale: z.string(),
  role: z.enum(['owner', 'adult'])
});
