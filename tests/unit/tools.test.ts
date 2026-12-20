import { describe, expect, it, vi } from 'vitest';
import type { RequestContext, ToolExecutionContext } from '../../worker/domain';
import {
  casaTools,
  executeCasaTool,
  mcpTools,
  type ToolServices
} from '../../worker/tools/registry';

const requestContext: RequestContext = {
  userId: 'user-1',
  email: 'q@example.com',
  householdId: 'house-1',
  role: 'owner',
  timezone: 'Europe/London',
  locale: 'en-GB'
};

const assistantContext: ToolExecutionContext = {
  ...requestContext,
  source: 'assistant',
  requestId: 'request-1'
};

const event = {
  id: '9cff7543-ae20-4822-950e-cd78d66bfcb7',
  title: 'Dentist',
  startsAt: '2026-10-01T09:00:00.000Z',
  endsAt: '2026-10-01T10:00:00.000Z',
  allDay: false,
  note: null,
  people: [],
  createdAt: '2026-09-23T08:00:00.000Z',
  updatedAt: '2026-09-23T08:00:00.000Z'
};

function services() {
  return {
    household: {
      get: vi.fn(async () => ({
        id: 'house-1',
        name: 'Home',
        timezone: 'Europe/London',
        locale: 'en-GB'
      }))
    },
    home: {
      get: vi.fn(async () => ({ profile: null, services: [], documents: [] })),
      updateHome: vi.fn(async () => ({ profile: null, services: [], documents: [] }))
    },
    people: {
      list: vi.fn(async () => []),
      create: vi.fn(
        async (_context: RequestContext, input: { displayName: string; color: string }) => ({
          id: 'person-1',
          displayName: input.displayName,
          color: input.color,
          linkedUserId: null
        })
      )
    },
    calendar: {
      list: vi.fn(async () => [event]),
      get: vi.fn(async () => event),
      create: vi.fn(async () => event),
      update: vi.fn(async () => ({ ...event, title: 'Moved' })),
      delete: vi.fn(async () => event)
    },
    search: {
      search: vi.fn(async () => [
        {
          type: 'calendar-event',
          id: event.id,
          title: event.title,
          subtitle: event.startsAt,
          score: 100
        }
      ])
    },
    audit: { record: vi.fn(async () => undefined) }
  } as unknown as ToolServices;
}

describe('Casa Tool Registry', () => {
  it('has stable domain and UI tools with explicit risk/source metadata', () => {
    expect(casaTools.map((tool) => tool.name)).toEqual([
      'household.get',
      'household.search',
      'home.get',
      'home.attention',
      'home.update',
      'people.list',
      'people.create',
      'calendar.list',
      'calendar.get',
      'calendar.create',
      'calendar.update',
      'calendar.delete',
      'rota.list',
      'rota.get',
      'rota.create',
      'rota.update',
      'rota.delete',
      'task.list',
      'task.create',
      'task.edit',
      'task.state',
      'planner.groups',
      'planner.createGroup',
      'planner.editGroup',
      'planner.schedule',
      'planner.exception',
      'planner.costs',
      'planner.budget',
      'planner.setBudget',
      'document.fileInfo',
      'ui.navigate'
    ]);
    const deletion = casaTools.find((tool) => tool.name === 'calendar.delete');
    expect(deletion).toMatchObject({
      confirmation: 'always',
      risk: 'destructive',
      mcpExposure: 'disabled'
    });
    expect(casaTools.find((tool) => tool.name === 'ui.navigate')).toMatchObject({
      surface: 'ui',
      mcpExposure: 'disabled'
    });
  });

  it.each(casaTools.map((tool) => [tool.name, tool]))(
    '%s rejects invalid schema input where required',
    (name, tool) => {
      if (
        name === 'household.get' ||
        name === 'home.get' ||
        name === 'people.list' ||
        name === 'rota.list'
      )
        return;
      expect(tool.inputSchema.safeParse({ definitely: 'wrong' }).success).toBe(false);
    }
  );

  it('people.create invokes the household-scoped service and audits it', async () => {
    const svc = services();
    const result = await executeCasaTool(
      'people.create',
      { displayName: 'Luca', color: '#4D9F82' },
      assistantContext,
      svc
    );
    expect(svc.people.create).toHaveBeenCalledWith(assistantContext, {
      displayName: 'Luca',
      color: '#4D9F82'
    });
    expect(svc.audit?.record).toHaveBeenCalledWith(
      assistantContext,
      'people.create',
      'success',
      expect.any(Number)
    );
    expect(result).toMatchObject({ displayName: 'Luca', linkedUserId: null });
  });

  it('household.search is a first-class deterministic tool', async () => {
    const svc = services();
    const result = await executeCasaTool(
      'household.search',
      { query: 'Dentist', types: ['calendar-event'] },
      assistantContext,
      svc
    );
    expect(svc.search.search).toHaveBeenCalledOnce();
    expect(result).toEqual([expect.objectContaining({ title: 'Dentist' })]);
  });

  it('home.attention is read-only, assistant-only and reuses household registry data', async () => {
    const svc = services();
    const result = await executeCasaTool('home.attention', {}, assistantContext, svc);
    expect(result).toMatchObject({ total: 0, items: [] });
    expect(svc.home.get).toHaveBeenCalledWith(assistantContext);
    expect(casaTools.find((tool) => tool.name === 'home.attention')).toMatchObject({
      risk: 'read',
      mcpExposure: 'disabled',
      allowedSources: ['assistant']
    });
  });

  it('ui.navigate returns a client effect without touching persistence', async () => {
    const result = await executeCasaTool(
      'ui.navigate',
      { target: 'calendar', eventId: event.id },
      assistantContext,
      services()
    );
    expect(result).toEqual({ effect: { type: 'navigate', target: 'calendar', eventId: event.id } });
  });

  it('keeps complete manual rota action parity available to Casa Brain', () => {
    const rotaTools = casaTools.filter((tool) => tool.name.startsWith('rota.'));
    expect(rotaTools.map((tool) => tool.name)).toEqual([
      'rota.list',
      'rota.get',
      'rota.create',
      'rota.update',
      'rota.delete'
    ]);
    expect(rotaTools.every((tool) => tool.allowedSources.includes('assistant'))).toBe(true);
    expect(casaTools.find((tool) => tool.name === 'rota.delete')).toMatchObject({
      confirmation: 'always',
      risk: 'destructive',
      allowedSources: ['assistant']
    });
  });

  it('rejects assistant-only tools when invoked from MCP', async () => {
    const mcpContext: ToolExecutionContext = {
      ...requestContext,
      source: 'mcp',
      requestId: 'mcp-1'
    };
    await expect(
      executeCasaTool('calendar.delete', { eventId: event.id }, mcpContext, services())
    ).rejects.toThrow(/not available|not exposed/i);
  });

  it('MCP exposure is an explicit safe subset of the canonical registry', () => {
    expect(mcpTools.map((tool) => tool.name)).toEqual([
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
  });

  it('rejects unknown tool names before any service can run', async () => {
    await expect(
      executeCasaTool('database.query', {}, assistantContext, services())
    ).rejects.toThrow('Unknown Casa tool');
  });
});
