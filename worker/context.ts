import type { Env } from './env';
import { requireUser } from './auth';
import type { CasaContext } from './domain';
import { createServices } from './services/factory';
import { CasaError } from './errors';

export async function requireCasaContext(request: Request, env: Env): Promise<CasaContext> {
  const user = await requireUser(request, env);
  const services = createServices(env);
  const membership = await services.repository.membershipForUser(user.id);
  if (!membership) throw new CasaError('conflict', 'Household setup required.');
  return {
    userId: user.id,
    email: user.email,
    householdId: membership.householdId,
    role: membership.role,
    timezone: membership.timezone,
    locale: membership.locale
  };
}
