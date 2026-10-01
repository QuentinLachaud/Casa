import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { OpenAIProvider } from '../../worker/ai/openai';
import { DEFAULT_OPENAI_MODEL, resolveOpenAIModel } from '../../worker/ai/factory';
import type { AIRequestContext } from '../../worker/ai/provider';
import type { CasaTool } from '../../worker/tools/registry';

const tool = {
  name: 'calendar.create',
  description: 'Create event',
  inputSchema: z.object({ title: z.string() }),
  risk: 'reversible-write',
  confirmation: 'never'
} as unknown as CasaTool;

const context: AIRequestContext = {
  householdTimezone: 'Europe/London',
  localNow: '2026-09-25 00:26:00',
  tools: [tool]
};

function mockCall(name: string, args: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (..._args: unknown[]) => ({
      ok: true,
      status: 200,
      json: async () => ({
        output: [{ type: 'function_call', name, arguments: JSON.stringify(args) }]
      })
    }))
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('OpenAI model resolution', () => {
  it('uses the supported Luna model by default and repairs the stale GPT-6 Luna value', () => {
    expect(DEFAULT_OPENAI_MODEL).toBe('gpt-5.6-luna');
    expect(resolveOpenAIModel(undefined)).toBe('gpt-5.6-luna');
    expect(resolveOpenAIModel('gpt-6-luna')).toBe('gpt-5.6-luna');
    expect(resolveOpenAIModel('  gpt-5.6-sol  ')).toBe('gpt-5.6-sol');
  });
});

describe('OpenAIProvider', () => {
  it('maps a Responses API function call back to a Casa capability', async () => {
    mockCall('casa_calendar_create', { title: 'Dinner' });
    const provider = new OpenAIProvider('secret-test-key', 'gpt-5.6-luna');
    await expect(
      provider.next([{ role: 'user', content: 'Add dinner' }], context)
    ).resolves.toEqual({
      kind: 'tool',
      toolName: 'calendar.create',
      input: { title: 'Dinner' }
    });
  });

  it('instructs the model to resolve natural rota references without asking for IDs', async () => {
    const fetchMock = vi.fn(async (...args: unknown[]) => ({
      ok: true,
      status: 200,
      json: async () => ({
        output: [
          {
            type: 'function_call',
            name: 'casa_respond',
            arguments: JSON.stringify({ message: 'Done.' })
          }
        ]
      }),
      request: args
    }));
    vi.stubGlobal('fetch', fetchMock);
    const provider = new OpenAIProvider('key', 'gpt-5.6-luna');
    await provider.next([{ role: 'user', content: 'Delete bedtime from Wednesday' }], context);

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    const body = JSON.parse(String(init?.body)) as { instructions?: string };
    expect(body.instructions).toContain('call rota.list first');
    expect(body.instructions).toContain('never ask the user for an internal rota ID');
  });

  it('maps final-answer and clarification functions', async () => {
    mockCall('casa_respond', { message: 'Dinner is at 19:00.' });
    const provider = new OpenAIProvider('key', 'gpt-5.6-luna');
    await expect(
      provider.next([{ role: 'user', content: 'When is dinner?' }], context)
    ).resolves.toEqual({ kind: 'final', message: 'Dinner is at 19:00.' });

    vi.unstubAllGlobals();
    mockCall('casa_clarify', { question: 'Which event?' });
    await expect(provider.next([{ role: 'user', content: 'Move it' }], context)).resolves.toEqual({
      kind: 'clarification',
      question: 'Which event?'
    });
  });
});
