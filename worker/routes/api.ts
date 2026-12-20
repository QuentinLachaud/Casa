import { Hono } from 'hono';
import type { Env } from '../env';
import { createAuth, requireUser } from '../auth';
import { createServices } from '../services/factory';
import { requireCasaContext } from '../context';
import { CasaAssistant } from '../ai/orchestrator';
import { createAIProvider } from '../ai/factory';
import { handleMcpRequest } from '../mcp/server';
import { LocalRateLimiter } from '../security/rateLimit';
import { CasaError, casaErrorStatus } from '../errors';
import { ZodError } from 'zod';
import { householdSearchSchema } from '../services/searchService';
import { buildHouseholdAttention } from '../services/attention';
import { buildPlannerCosts } from '../services/plannerCosts';

const aiLimiter = new LocalRateLimiter(30, 60_000);
const mcpLimiter = new LocalRateLimiter(120, 60_000);

function normaliseOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function allowedOrigin(request: Request, env: Env): boolean {
  const origin = normaliseOrigin(request.headers.get('Origin') ?? undefined);
  if (!origin) return true;
  const requestOrigin = new URL(request.url).origin;
  const allowed = new Set(
    [requestOrigin, normaliseOrigin(env.APP_ORIGIN), normaliseOrigin(env.BETTER_AUTH_URL)].filter(
      (value): value is string => Boolean(value)
    )
  );
  return allowed.has(origin);
}

export const api = new Hono<{ Bindings: Env }>();

api.use('*', async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !allowedOrigin(c.req.raw, c.env)) {
    return c.json({ error: 'Request origin is not allowed.' }, 403);
  }
  await next();
});

api.get('/api/public-config', (c) =>
  c.json({ googleSignIn: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET) })
);

api.all('/api/auth/*', async (c) =>
  createAuth(c.env, c.req.raw, (promise) => c.executionCtx.waitUntil(promise)).handler(c.req.raw)
);

api.get('/api/session', async (c) => {
  const user = await requireUser(c.req.raw, c.env);
  const services = createServices(c.env);
  const household = await services.household.getByUser(user);
  const people = household
    ? await services.people.list({
        userId: user.id,
        email: user.email,
        householdId: household.id,
        role: household.role,
        timezone: household.timezone,
        locale: household.locale
      })
    : [];
  return c.json({ user, household, people });
});

api.post('/api/household', async (c) => {
  const user = await requireUser(c.req.raw, c.env);
  const result = await createServices(c.env).household.create(user, await c.req.json());
  return c.json(result, 201);
});

api.get('/api/household', async (c) => {
  const user = await requireUser(c.req.raw, c.env);
  const result = await createServices(c.env).household.getByUser(user);
  if (!result) return c.json({ error: 'Household setup required.' }, 404);
  return c.json(result);
});

api.get('/api/people', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).people.list(context));
});

api.post('/api/people', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).people.create(context, await c.req.json()), 201);
});

api.post('/api/household/search', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const input = householdSearchSchema.parse(await c.req.json());
  return c.json(await createServices(c.env).search.search(context, input));
});

api.get('/api/home/attention', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(
    buildHouseholdAttention(await createServices(c.env).home.get(context), context.timezone)
  );
});

api.get('/api/planner', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).planner.snapshot(context));
});

api.post('/api/planner/tasks', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).planner.createTask(context, await c.req.json()), 201);
});

api.patch('/api/planner/tasks', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).planner.editTask(context, await c.req.json()));
});

api.post('/api/planner/task-state', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).planner.stateTask(context, await c.req.json()));
});

api.post('/api/planner/groups', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).planner.createGroup(context, await c.req.json()), 201);
});

api.patch('/api/planner/groups', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).planner.editGroup(context, await c.req.json()));
});

api.put('/api/planner/budget', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).planner.setBudget(context, await c.req.json()));
});

api.get('/api/planner/costs', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(buildPlannerCosts(await createServices(c.env).home.get(context)));
});

api.get('/api/planner/schedule', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(
    await createServices(c.env).planner.schedule(context, { date: c.req.query('date') })
  );
});

api.put('/api/planner/schedule', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).planner.setException(context, await c.req.json()));
});

api.get('/api/home', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).home.get(context));
});

api.put('/api/home', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const services = createServices(c.env);
  const result = await services.home.updateHome(context, await c.req.json());
  await services.googleCalendar.syncDerivedEvents(context).catch(() => undefined);
  return c.json(result);
});

api.post('/api/home/services', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const services = createServices(c.env);
  const result = await services.home.createService(context, await c.req.json());
  await services.googleCalendar.syncDerivedEvents(context).catch(() => undefined);
  return c.json(result, 201);
});

api.put('/api/home/services/:id', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const services = createServices(c.env);
  const result = await services.home.updateService(context, c.req.param('id'), await c.req.json());
  await services.googleCalendar.syncDerivedEvents(context).catch(() => undefined);
  return c.json(result);
});

api.delete('/api/home/services/:id', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).home.deleteService(context, c.req.param('id')));
});

api.get('/api/documents/:id/file/info', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  c.header('Cache-Control', 'private, no-store');
  return c.json(await createServices(c.env).documentVault.info(context, c.req.param('id')));
});

api.post('/api/documents/:id/file', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  c.header('Cache-Control', 'private, no-store');
  return c.json(
    await createServices(c.env).documentVault.upload(context, c.req.param('id'), c.req.raw),
    201
  );
});

api.get('/api/documents/:id/file', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return createServices(c.env).documentVault.download(context, c.req.param('id'));
});

api.delete('/api/documents/:id/file', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  c.header('Cache-Control', 'private, no-store');
  await createServices(c.env).documentVault.remove(
    context,
    c.req.param('id'),
    c.req.header('If-Match')
  );
  return c.json({ removed: true });
});

api.post('/api/documents', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const services = createServices(c.env);
  const result = await services.home.createDocument(context, await c.req.json());
  await services.googleCalendar.syncDerivedEvents(context).catch(() => undefined);
  return c.json(result, 201);
});

api.put('/api/documents/:id', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const services = createServices(c.env);
  const result = await services.home.updateDocument(context, c.req.param('id'), await c.req.json());
  await services.googleCalendar.syncDerivedEvents(context).catch(() => undefined);
  return c.json(result);
});

api.delete('/api/documents/:id', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).home.deleteDocument(context, c.req.param('id')));
});

api.get('/api/google-calendar/status', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).googleCalendar.status(context));
});

api.get('/api/google-calendar/calendars', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).googleCalendar.calendars(context));
});

api.get('/api/google-calendar/events', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const from = c.req.query('from');
  const to = c.req.query('to');
  if (!from || !to) return c.json({ error: 'Calendar range is required.' }, 400);
  return c.json(await createServices(c.env).googleCalendar.events(context, from, to));
});

api.put('/api/google-calendar/preferences', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(
    await createServices(c.env).googleCalendar.setPreferences(context, await c.req.json())
  );
});

api.post('/api/google-calendar/sync', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).googleCalendar.syncDerivedEvents(context));
});

api.get('/api/calendar', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const from = c.req.query('from');
  const to = c.req.query('to');
  return c.json(await createServices(c.env).calendar.list(context, { from, to }));
});

api.post('/api/calendar', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).calendar.create(context, await c.req.json()), 201);
});

api.get('/api/calendar/:eventId', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(
    await createServices(c.env).calendar.get(context, { eventId: c.req.param('eventId') })
  );
});

api.put('/api/calendar/:eventId', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const body = (await c.req.json()) as Record<string, unknown>;
  return c.json(
    await createServices(c.env).calendar.update(context, {
      ...body,
      eventId: c.req.param('eventId')
    })
  );
});

api.delete('/api/calendar/:eventId', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(
    await createServices(c.env).calendar.delete(context, { eventId: c.req.param('eventId') })
  );
});

api.get('/api/rota', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).rota.list(context, {}));
});

api.post('/api/rota', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).rota.create(context, await c.req.json()), 201);
});

api.get('/api/rota/:rotaItemId', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(
    await createServices(c.env).rota.get(context, { rotaItemId: c.req.param('rotaItemId') })
  );
});

api.put('/api/rota/:rotaItemId', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const body = (await c.req.json()) as Record<string, unknown>;
  return c.json(
    await createServices(c.env).rota.update(context, {
      ...body,
      rotaItemId: c.req.param('rotaItemId')
    })
  );
});

api.delete('/api/rota/:rotaItemId', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(
    await createServices(c.env).rota.delete(context, { rotaItemId: c.req.param('rotaItemId') })
  );
});

api.post('/api/invites', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  return c.json(await createServices(c.env).invites.create(context, await c.req.json()), 201);
});

api.post('/api/invites/accept', async (c) => {
  const user = await requireUser(c.req.raw, c.env);
  return c.json(await createServices(c.env).invites.accept(user, await c.req.json()));
});

api.post('/api/casa', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  if (!aiLimiter.allow(context.userId))
    return c.json({ error: 'Casa is receiving too many requests. Try again shortly.' }, 429);
  const body = (await c.req.json()) as { message?: unknown };
  if (typeof body.message !== 'string' || !body.message.trim() || body.message.length > 2000) {
    return c.json({ error: 'Enter a short request for Casa.' }, 400);
  }
  const services = createServices(c.env);
  const assistant = new CasaAssistant(
    createAIProvider(c.env),
    services,
    c.env.CASA_CONFIRMATION_SECRET ?? c.env.BETTER_AUTH_SECRET
  );
  return c.json(await assistant.handle(body.message.trim(), context));
});

api.post('/api/casa/confirm', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  const body = (await c.req.json()) as { token?: unknown };
  if (typeof body.token !== 'string')
    return c.json({ error: 'Confirmation is no longer valid.' }, 400);
  const services = createServices(c.env);
  const assistant = new CasaAssistant(
    createAIProvider(c.env),
    services,
    c.env.CASA_CONFIRMATION_SECRET ?? c.env.BETTER_AUTH_SECRET
  );
  return c.json(await assistant.confirm(body.token, context));
});

api.all('/mcp', async (c) => {
  const context = await requireCasaContext(c.req.raw, c.env);
  if (!mcpLimiter.allow(context.userId)) return c.json({ error: 'Too many MCP requests.' }, 429);
  const services = createServices(c.env);
  return handleMcpRequest(c.req.raw, context, services);
});

api.notFound((c) => c.json({ error: 'Not found.' }, 404));

api.onError((error, c) => {
  const requestId = crypto.randomUUID();
  const status =
    error instanceof CasaError
      ? casaErrorStatus(error.kind)
      : error instanceof ZodError
        ? 400
        : 500;
  console.error(
    JSON.stringify({
      event: 'request_failed',
      requestId,
      method: c.req.method,
      path: new URL(c.req.url).pathname,
      error: error.name
    })
  );
  const message =
    status === 500
      ? 'Casa could not complete that request.'
      : error instanceof ZodError
        ? 'Check the information and try again.'
        : error.message;
  return c.json({ error: message, requestId }, status);
});
