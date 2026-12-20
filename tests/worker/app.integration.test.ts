import { env as cloudflareEnv } from 'cloudflare:workers';
import type { Env } from '../../worker/env';
import { describe, expect, it } from 'vitest';
import app from '../../worker/app';

const env = cloudflareEnv as unknown as Env;

const origin = 'http://localhost';

async function call(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('Origin', origin);
  if (init.body) headers.set('Content-Type', 'application/json');
  return app.request(path, { ...init, headers }, env);
}

function cookieFrom(response: Response): string {
  const raw = response.headers.get('set-cookie') ?? '';
  const match = raw.match(/(?:^|,\s*)([^=;]*session_token[^=;]*)=([^;]+)/i);
  if (!match?.[1] || !match[2]) throw new Error(`Session cookie missing: ${raw}`);
  return `${match[1]}=${match[2]}`;
}

async function signup(email: string, name = 'Test User') {
  const response = await call('/api/auth/sign-up/email', {
    method: 'POST',
    body: JSON.stringify({ email, name, password: 'test-password-123' })
  });
  expect(response.status).toBeLessThan(400);
  return cookieFrom(response);
}

async function authed(cookie: string, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('Cookie', cookie);
  return call(path, { ...init, headers });
}

async function createHousehold(cookie: string, name = 'Home') {
  const response = await authed(cookie, '/api/household', {
    method: 'POST',
    body: JSON.stringify({
      name,
      displayName: name === 'Home' ? 'Quentin' : 'Other',
      color: '#5B7CFA',
      timezone: 'Europe/London',
      locale: 'en-GB'
    })
  });
  expect(response.status).toBe(201);
  return response.json() as Promise<{ id: string }>;
}

describe('production auth origin resilience', () => {
  it('accepts same-origin production auth when configured auth origins are stale', async () => {
    const productionOrigin = 'https://casa.quentin-lachaud.workers.dev';
    const staleEnv = {
      ...env,
      BETTER_AUTH_URL: 'http://localhost:5173',
      APP_ORIGIN: 'http://localhost:5173'
    } as Env;
    const response = await app.request(
      `${productionOrigin}/api/auth/sign-up/email`,
      {
        method: 'POST',
        headers: {
          Origin: productionOrigin,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'production-origin@example.com',
          name: 'Production Origin',
          password: 'test-password-123'
        })
      },
      staleEnv
    );

    expect(response.status).toBeLessThan(400);
    expect(response.headers.get('set-cookie')).toMatch(/session_token/i);
  });

  it('still rejects a genuinely foreign write origin', async () => {
    const response = await app.request(
      'https://casa.quentin-lachaud.workers.dev/api/auth/sign-up/email',
      {
        method: 'POST',
        headers: {
          Origin: 'https://evil.example',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: 'foreign-origin@example.com',
          name: 'Foreign Origin',
          password: 'test-password-123'
        })
      },
      env
    );

    expect(response.status).toBe(403);
  });
});

describe('auth and household isolation', () => {
  it('rejects unauthenticated Casa access', async () => {
    const response = await call('/api/session');
    expect(response.status).toBe(401);
  });

  it('creates a household with a linked person and supports an unlinked person', async () => {
    const cookie = await signup('owner@example.com');
    const household = await createHousehold(cookie);
    const session = await authed(cookie, '/api/session');
    const body = (await session.json()) as {
      household: { id: string };
      people: Array<{ linkedUserId: string | null }>;
    };
    expect(body.household.id).toBe(household.id);
    expect(body.people).toHaveLength(1);
    expect(body.people[0]?.linkedUserId).toBeTruthy();

    const personResponse = await authed(cookie, '/api/people', {
      method: 'POST',
      body: JSON.stringify({ displayName: 'Luca', color: '#4D9F82' })
    });
    expect(personResponse.status).toBe(201);
    expect(
      ((await personResponse.json()) as { linkedUserId: string | null }).linkedUserId
    ).toBeNull();
  });

  it('does not allow event IDOR across households', async () => {
    const ownerCookie = await signup('one@example.com', 'One');
    await createHousehold(ownerCookie, 'One Home');
    const peopleResponse = await authed(ownerCookie, '/api/people');
    const people = (await peopleResponse.json()) as Array<{ id: string }>;
    const create = await authed(ownerCookie, '/api/calendar', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Private event',
        startsAt: '2026-10-01T09:00:00.000Z',
        endsAt: '2026-10-01T10:00:00.000Z',
        allDay: false,
        personIds: [people[0]!.id]
      })
    });
    const event = (await create.json()) as { id: string };

    const otherCookie = await signup('two@example.com', 'Two');
    await createHousehold(otherCookie, 'Two Home');
    expect((await authed(otherCookie, `/api/calendar/${event.id}`)).status).toBe(404);
    expect(
      (
        await authed(otherCookie, `/api/calendar/${event.id}`, {
          method: 'PUT',
          body: JSON.stringify({ title: 'Stolen' })
        })
      ).status
    ).toBe(404);
    expect(
      (await authed(otherCookie, `/api/calendar/${event.id}`, { method: 'DELETE' })).status
    ).toBe(404);

    const ownerRead = await authed(ownerCookie, `/api/calendar/${event.id}`);
    expect(ownerRead.status).toBe(200);
    expect(((await ownerRead.json()) as { title: string }).title).toBe('Private event');
  });
});

describe('calendar', () => {
  it('creates, reads, lists, updates and deletes events with one or many people', async () => {
    const cookie = await signup('calendar@example.com');
    await createHousehold(cookie);
    const existing = (await (await authed(cookie, '/api/people')).json()) as Array<{ id: string }>;
    const luca = (await (
      await authed(cookie, '/api/people', {
        method: 'POST',
        body: JSON.stringify({ displayName: 'Luca', color: '#4D9F82' })
      })
    ).json()) as { id: string };
    const createdResponse = await authed(cookie, '/api/calendar', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Dentist',
        startsAt: '2026-10-04T09:00:00.000Z',
        endsAt: '2026-10-04T09:45:00.000Z',
        allDay: false,
        note: 'Bring forms',
        personIds: [existing[0]!.id, luca.id]
      })
    });
    expect(createdResponse.status).toBe(201);
    const created = (await createdResponse.json()) as {
      id: string;
      people: unknown[];
      startsAt: string;
    };
    expect(created.people).toHaveLength(2);
    expect(new Date(created.startsAt).toISOString()).toBe('2026-10-04T09:00:00.000Z');

    const listed = await authed(
      cookie,
      '/api/calendar?from=2026-10-01T00%3A00%3A00.000Z&to=2026-11-01T00%3A00%3A00.000Z'
    );
    expect((await listed.json()) as unknown[]).toHaveLength(1);

    const updated = await authed(cookie, `/api/calendar/${created.id}`, {
      method: 'PUT',
      body: JSON.stringify({ title: 'Dentist moved', personIds: [luca.id] })
    });
    expect((await updated.json()) as { title: string; people: unknown[] }).toMatchObject({
      title: 'Dentist moved',
      people: [expect.any(Object)]
    });

    const deleted = await authed(cookie, `/api/calendar/${created.id}`, { method: 'DELETE' });
    expect(deleted.status).toBe(200);
    expect((await authed(cookie, `/api/calendar/${created.id}`)).status).toBe(404);
  });

  it('creates all-day events with a sensible default duration and rejects invalid ranges', async () => {
    const cookie = await signup('allday@example.com');
    await createHousehold(cookie);
    const response = await authed(cookie, '/api/calendar', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Holiday',
        startsAt: '2026-10-10T00:00:00.000Z',
        allDay: true,
        personIds: []
      })
    });
    const event = (await response.json()) as { startsAt: string; endsAt: string; allDay: boolean };
    expect(event.allDay).toBe(true);
    expect(new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()).toBe(86_400_000);

    const invalid = await authed(cookie, '/api/calendar', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Broken',
        startsAt: '2026-10-10T10:00:00.000Z',
        endsAt: '2026-10-10T09:00:00.000Z',
        allDay: false,
        personIds: []
      })
    });
    expect(invalid.status).toBe(400);
  });
});

describe('rota', () => {
  it('persists recurring weekday sets and enforces household isolation', async () => {
    const cookie = await signup('rota@example.com');
    await createHousehold(cookie);
    const people = (await (await authed(cookie, '/api/people')).json()) as Array<{ id: string }>;
    const luca = (await (
      await authed(cookie, '/api/people', {
        method: 'POST',
        body: JSON.stringify({ displayName: 'Luca', color: '#4D9F82' })
      })
    ).json()) as { id: string };

    const createdResponse = await authed(cookie, '/api/rota', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Morning with Luca',
        startMinute: 420,
        durationMinutes: 90,
        color: '#5B7CFA',
        weekdays: [0, 1, 2, 3, 4],
        personIds: [people[0]!.id, luca.id]
      })
    });
    expect(createdResponse.status).toBe(201);
    const created = (await createdResponse.json()) as {
      id: string;
      weekdays: number[];
      people: unknown[];
    };
    expect(created.weekdays).toEqual([0, 1, 2, 3, 4]);
    expect(created.people).toHaveLength(2);

    const listed = await authed(cookie, '/api/rota');
    const listBody = (await listed.json()) as Array<{ id: string }>;
    expect(listBody.map((item) => item.id)).toContain(created.id);

    const updated = await authed(cookie, `/api/rota/${created.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        title: 'Morning shift',
        weekdays: [0, 2, 4],
        personIds: [luca.id]
      })
    });
    expect(await updated.json()).toMatchObject({
      title: 'Morning shift',
      weekdays: [0, 2, 4],
      people: [expect.objectContaining({ id: luca.id })]
    });

    const otherCookie = await signup('rota-other@example.com', 'Other');
    await createHousehold(otherCookie, 'Other Rota Home');
    expect((await authed(otherCookie, `/api/rota/${created.id}`)).status).toBe(404);
    expect(
      (
        await authed(otherCookie, `/api/rota/${created.id}`, {
          method: 'PUT',
          body: JSON.stringify({ title: 'Not yours' })
        })
      ).status
    ).toBe(404);

    const deleted = await authed(cookie, `/api/rota/${created.id}`, { method: 'DELETE' });
    expect(deleted.status).toBe(200);
    expect((await authed(cookie, `/api/rota/${created.id}`)).status).toBe(404);
  });
});

describe('household invitations', () => {
  it('accepts a valid invite into the correct household and rejects reuse', async () => {
    const ownerCookie = await signup('invite-owner@example.com', 'Owner');
    const household = await createHousehold(ownerCookie);
    const inviteResponse = await authed(ownerCookie, '/api/invites', {
      method: 'POST',
      body: JSON.stringify({ intendedEmail: 'adult@example.com' })
    });
    const invite = (await inviteResponse.json()) as { inviteUrl: string };
    const token = invite.inviteUrl.split('/invite/')[1]!;
    const adultCookie = await signup('adult@example.com', 'Adult');
    const accepted = await authed(adultCookie, '/api/invites/accept', {
      method: 'POST',
      body: JSON.stringify({ token })
    });
    expect(accepted.status).toBe(200);
    expect(((await accepted.json()) as { householdId: string }).householdId).toBe(household.id);
    const session = await authed(adultCookie, '/api/session');
    expect(((await session.json()) as { household: { id: string } }).household.id).toBe(
      household.id
    );
    const reused = await authed(adultCookie, '/api/invites/accept', {
      method: 'POST',
      body: JSON.stringify({ token })
    });
    expect(reused.status).toBe(409);
  });

  it('rejects expired invites', async () => {
    const ownerCookie = await signup('expired-owner@example.com');
    await createHousehold(ownerCookie);
    const invite = (await (
      await authed(ownerCookie, '/api/invites', { method: 'POST', body: JSON.stringify({}) })
    ).json()) as { inviteUrl: string };
    await env.DB.prepare('UPDATE household_invites SET expires_at = 0').run();
    const token = invite.inviteUrl.split('/invite/')[1]!;
    const otherCookie = await signup('expired-adult@example.com');
    const response = await authed(otherCookie, '/api/invites/accept', {
      method: 'POST',
      body: JSON.stringify({ token })
    });
    expect(response.status).toBe(400);
  });
});

function parseMcpResponse(text: string): Record<string, unknown> {
  const dataLine = text
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.startsWith('data:'));
  const payload = dataLine ? dataLine.slice(5).trim() : text.trim();
  return JSON.parse(payload) as Record<string, unknown>;
}

async function mcp(cookie: string | null, body: unknown) {
  const headers = new Headers({ Accept: 'application/json, text/event-stream' });
  if (cookie) headers.set('Cookie', cookie);
  return call('/mcp', { method: 'POST', headers, body: JSON.stringify(body) });
}

describe('MCP', () => {
  it('rejects unauthenticated MCP requests', async () => {
    const response = await mcp(null, {
      jsonrpc: '2.0',
      id: 'tools-unauthenticated',
      method: 'tools/list',
      params: {}
    });
    expect(response.status).toBe(401);
  });

  it('lists the same registered tools and keeps tool output household-scoped', async () => {
    const cookie = await signup('mcp-owner@example.com', 'MCP Owner');
    await createHousehold(cookie, 'MCP Home');
    await authed(cookie, '/api/people', {
      method: 'POST',
      body: JSON.stringify({ displayName: 'Luca', color: '#4D9F82' })
    });

    const otherCookie = await signup('mcp-other@example.com', 'MCP Other');
    await createHousehold(otherCookie, 'Other MCP Home');
    await authed(otherCookie, '/api/people', {
      method: 'POST',
      body: JSON.stringify({ displayName: 'Private Other Person', color: '#8D5CF6' })
    });

    const listResponse = await mcp(cookie, {
      jsonrpc: '2.0',
      id: 'tools-list',
      method: 'tools/list',
      params: {}
    });
    expect(listResponse.status).toBe(200);
    const listPayload = parseMcpResponse(await listResponse.text());
    const listedNames = (listPayload.result as { tools: Array<{ name: string }> }).tools.map(
      (tool) => tool.name
    );
    expect(listedNames).toEqual([
      'household.get',
      'household.search',
      'home.get',
      'home.update',
      'people.list',
      'people.create',
      'calendar.list',
      'calendar.get',
      'calendar.create',
      'calendar.update',
      'rota.list',
      'rota.get',
      'rota.create',
      'rota.update'
    ]);
    expect(listedNames).not.toContain('calendar.delete');
    expect(listedNames).not.toContain('ui.navigate');

    const normalPeople = (await (await authed(cookie, '/api/people')).json()) as Array<{
      displayName: string;
    }>;
    const callResponse = await mcp(cookie, {
      jsonrpc: '2.0',
      id: 'people-list',
      method: 'tools/call',
      params: { name: 'people.list', arguments: {} }
    });
    expect(callResponse.status).toBe(200);
    const callPayload = parseMcpResponse(await callResponse.text());
    expect(JSON.stringify(callPayload)).toContain('Luca');
    expect(JSON.stringify(callPayload)).not.toContain('Private Other Person');
    for (const person of normalPeople) {
      expect(JSON.stringify(callPayload)).toContain(person.displayName);
    }

    const searchResponse = await mcp(cookie, {
      jsonrpc: '2.0',
      id: 'household-search',
      method: 'tools/call',
      params: { name: 'household.search', arguments: { query: 'Luca', types: ['person'] } }
    });
    expect(searchResponse.status).toBe(200);
    expect(JSON.stringify(parseMcpResponse(await searchResponse.text()))).toContain('Luca');

    const audits = await env.DB.prepare(
      "SELECT source, tool_name, status FROM casa_tool_audit WHERE source = 'mcp' ORDER BY created_at"
    ).all<{ source: string; tool_name: string; status: string }>();
    expect(audits.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: 'mcp', tool_name: 'people.list', status: 'success' }),
        expect.objectContaining({ source: 'mcp', tool_name: 'household.search', status: 'success' })
      ])
    );
  });

  it('rejects invalid MCP tool input with a structured protocol error', async () => {
    const cookie = await signup('mcp-invalid@example.com', 'MCP Invalid');
    await createHousehold(cookie, 'Invalid MCP Home');
    const response = await mcp(cookie, {
      jsonrpc: '2.0',
      id: 'people-invalid',
      method: 'tools/call',
      params: { name: 'people.create', arguments: {} }
    });
    expect(response.status).toBe(200);
    const payload = parseMcpResponse(await response.text());
    expect(payload).toHaveProperty('result.isError', true);
    expect(JSON.stringify(payload)).toMatch(/invalid|validation|arguments/i);
  });
});

describe('household knowledge', () => {
  it('finds shared records and recorded deadlines without leaking them to another household', async () => {
    const owner = await signup('knowledge-owner@example.com');
    await createHousehold(owner, 'Knowledge home');
    const other = await signup('knowledge-other@example.com');
    await createHousehold(other, 'Other home');
    const created = await authed(owner, '/api/documents', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Private travel document',
        documentType: 'Passport',
        tags: ['travel'],
        expiryDate: '2020-01-01'
      })
    });
    expect(created.status).toBe(201);
    const searchRequest = { method: 'POST', body: JSON.stringify({ query: 'passport' }) };
    const search = await authed(owner, '/api/household/search', searchRequest);
    expect(search.status).toBe(200);
    expect(await search.json()).toEqual([
      expect.objectContaining({ title: 'Private travel document', type: 'document' })
    ]);
    expect(await (await authed(other, '/api/household/search', searchRequest)).json()).toEqual([]);
    expect(
      (
        await authed(owner, '/api/household/search', {
          method: 'POST',
          body: JSON.stringify({ query: ' ' })
        })
      ).status
    ).toBe(400);
    expect((await call('/api/household/search', searchRequest)).status).toBe(401);
    const due = await authed(owner, '/api/home/attention');
    expect(due.status).toBe(200);
    expect(await due.json()).toMatchObject({
      total: 1,
      items: [{ title: 'Private travel document', date: '2020-01-01', target: 'documents' }]
    });
    expect(await (await authed(other, '/api/home/attention')).json()).toMatchObject({
      total: 0,
      items: []
    });
    expect((await call('/api/home/attention')).status).toBe(401);
  });
});
