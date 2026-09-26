import { describe, expect, it, vi } from 'vitest';
import type { CasaContext } from '../../worker/domain';
import type { AIDecision, AIMessage, AIProvider, AIRequestContext } from '../../worker/ai/provider';
import { CasaAssistant } from '../../worker/ai/orchestrator';
import type { ToolServices } from '../../worker/tools/registry';

class SequenceProvider implements AIProvider {
  readonly calls: Array<{ messages: readonly AIMessage[]; context: AIRequestContext }> = [];

  constructor(private readonly decisions: AIDecision[]) {}

  async next(messages: readonly AIMessage[], context: AIRequestContext): Promise<AIDecision> {
    this.calls.push({ messages: structuredClone(messages), context });
    const decision = this.decisions.shift();
    if (!decision) throw new Error('Provider decision queue exhausted');
    return decision;
  }
}

class FailingProvider implements AIProvider {
  async next(_messages: readonly AIMessage[], _context: AIRequestContext): Promise<AIDecision> {
    throw new Error('provider unavailable');
  }
}

const context: CasaContext = {
  userId: 'u',
  email: 'q@example.com',
  householdId: 'h',
  role: 'owner',
  timezone: 'Europe/London',
  locale: 'en-GB'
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

function services(createImpl = vi.fn(async () => event)) {
  const remembered: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  return {
    household: {
      get: vi.fn(async () => ({
        id: 'h',
        name: 'Home',
        timezone: 'Europe/London',
        locale: 'en-GB'
      }))
    },
    people: { list: vi.fn(async () => []), create: vi.fn() },
    calendar: {
      list: vi.fn(async () => [event]),
      get: vi.fn(async () => event),
      create: createImpl,
      update: vi.fn(async () => event),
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
    conversation: {
      recent: vi.fn(async () => [
        {
          role: 'assistant' as const,
          content: 'Earlier context',
          createdAt: '2026-09-23T08:00:00.000Z'
        }
      ]),
      append: vi.fn(async (_context: CasaContext, role: 'user' | 'assistant', content: string) => {
        remembered.push({ role, content });
      })
    },
    audit: { record: vi.fn(async () => undefined) },
    remembered
  } as unknown as ToolServices & {
    remembered: Array<{ role: 'user' | 'assistant'; content: string }>;
  };
}

function createDecision(): AIDecision {
  return {
    kind: 'tool',
    toolName: 'calendar.create',
    input: {
      title: 'Dentist',
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      allDay: false,
      personIds: []
    }
  };
}

describe('Casa Brain orchestration', () => {
  it('executes bounded multi-step tools and only reports the provider final answer after observations', async () => {
    const svc = services();
    const provider = new SequenceProvider([
      createDecision(),
      { kind: 'tool', toolName: 'ui.navigate', input: { target: 'calendar', eventId: event.id } },
      { kind: 'final', message: 'Dentist is added. I opened it in Calendar.' }
    ]);
    const assistant = new CasaAssistant(provider, svc, 'secret-secret-secret');

    const result = await assistant.handle('Add dentist and show it to me', context);

    expect(svc.calendar.create).toHaveBeenCalledOnce();
    expect(result).toMatchObject({
      status: 'ok',
      message: 'Dentist is added. I opened it in Calendar.',
      didWrite: true,
      effects: [{ type: 'navigate', target: 'calendar', eventId: event.id }]
    });
    expect(provider.calls).toHaveLength(3);
    expect(provider.calls[1]?.messages.at(-1)).toMatchObject({
      role: 'tool',
      toolName: 'calendar.create'
    });
    expect(provider.calls[2]?.messages.at(-1)).toMatchObject({
      role: 'tool',
      toolName: 'ui.navigate'
    });
  });

  it('uses recent persistent conversation context and remembers the current exchange', async () => {
    const svc = services();
    const provider = new SequenceProvider([
      { kind: 'final', message: 'The earlier context is available.' }
    ]);
    const assistant = new CasaAssistant(provider, svc, 'secret-secret-secret');

    await assistant.handle('Continue that', context);

    expect(provider.calls[0]?.messages).toEqual([
      { role: 'assistant', content: 'Earlier context' },
      { role: 'user', content: 'Continue that' }
    ]);
    expect(svc.conversation?.append).toHaveBeenCalledTimes(2);
  });

  it('can resolve a named household item through search before navigating', async () => {
    const svc = services();
    const provider = new SequenceProvider([
      {
        kind: 'tool',
        toolName: 'household.search',
        input: { query: 'Dentist', types: ['calendar-event'] }
      },
      { kind: 'tool', toolName: 'ui.navigate', input: { target: 'calendar', eventId: event.id } },
      { kind: 'final', message: 'Opened Dentist.' }
    ]);
    const result = await new CasaAssistant(provider, svc, 'secret-secret-secret').handle(
      'Open Dentist',
      context
    );

    expect(svc.search.search).toHaveBeenCalledOnce();
    expect(result.effects).toEqual([{ type: 'navigate', target: 'calendar', eventId: event.id }]);
  });

  it('does not fabricate success when tool execution fails', async () => {
    const failing = vi.fn(async () => {
      throw new Error('write failed');
    });
    const assistant = new CasaAssistant(
      new SequenceProvider([createDecision()]),
      services(failing),
      'secret-secret-secret'
    );
    await expect(assistant.handle('Add dentist', context)).rejects.toThrow('write failed');
  });

  it('rejects unknown tool names and malformed inputs safely', async () => {
    const unknown = new CasaAssistant(
      new SequenceProvider([{ kind: 'tool', toolName: 'sql.run', input: {} }]),
      services(),
      'secret-secret-secret'
    );
    expect((await unknown.handle('do it', context)).status).toBe('clarification');

    const malformed = new CasaAssistant(
      new SequenceProvider([{ kind: 'tool', toolName: 'calendar.create', input: { title: '' } }]),
      services(),
      'secret-secret-secret'
    );
    expect((await malformed.handle('add', context)).status).toBe('clarification');
  });

  it('passes through one short clarification', async () => {
    const assistant = new CasaAssistant(
      new SequenceProvider([{ kind: 'clarification', question: 'Which dentist appointment?' }]),
      services(),
      'secret-secret-secret'
    );
    expect(await assistant.handle('Delete dentist', context)).toMatchObject({
      status: 'clarification',
      message: 'Which dentist appointment?'
    });
  });

  it('requires signed confirmation for destructive in-app tools', async () => {
    const svc = services();
    const assistant = new CasaAssistant(
      new SequenceProvider([
        { kind: 'tool', toolName: 'calendar.delete', input: { eventId: event.id } }
      ]),
      svc,
      'secret-secret-secret'
    );
    const pending = await assistant.handle('Delete dentist', context);
    expect(pending.status).toBe('confirmation');
    expect(svc.calendar.delete).not.toHaveBeenCalled();

    const confirmed = await assistant.confirm(pending.confirmationToken!, context);
    expect(confirmed.status).toBe('ok');
    expect(svc.calendar.delete).toHaveBeenCalledOnce();
  });

  it('stops a provider that keeps requesting tools instead of looping forever', async () => {
    const svc = services();
    const provider = new SequenceProvider(
      Array.from(
        { length: 6 },
        () => ({ kind: 'tool', toolName: 'people.list', input: {} }) as AIDecision
      )
    );
    const result = await new CasaAssistant(provider, svc, 'secret-secret-secret').handle(
      'Keep going forever',
      context
    );
    expect(result.status).toBe('clarification');
    expect(result.message).toMatch(/could not complete/i);
    expect(provider.calls).toHaveLength(6);
  });

  it('returns a visible non-success response when the AI provider fails', async () => {
    const result = await new CasaAssistant(
      new FailingProvider(),
      services(),
      'secret-secret-secret'
    ).handle('Add dinner', context);

    expect(result).toMatchObject({
      status: 'clarification',
      message: expect.stringMatching(/temporarily unavailable/i),
      didWrite: false
    });
  });

  it('fails gracefully when no AI provider is configured', async () => {
    const result = await new CasaAssistant(null, services(), 'secret').handle(
      'Add dinner',
      context
    );
    expect(result).toEqual({ status: 'clarification', message: 'AI is not configured yet.' });
  });
});
