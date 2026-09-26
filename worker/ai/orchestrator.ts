import { ZodError } from 'zod';
import type { CasaContext, CasaUiEffect, ToolExecutionContext } from '../domain';
import type { AIDecision, AIMessage, AIProvider } from './provider';
import { assistantTools, executeCasaTool, getCasaTool, type ToolServices } from '../tools/registry';
import { issueConfirmation, verifyConfirmation } from '../security/confirmation';

export interface CasaBarResult {
  status: 'ok' | 'clarification' | 'confirmation';
  message: string;
  confirmationToken?: string;
  data?: unknown;
  effects?: CasaUiEffect[];
  didWrite?: boolean;
}

const MAX_TOOL_STEPS = 6;

function formatResult(toolName: string, data: unknown): string {
  const event = data as { title?: string; startsAt?: string; displayName?: string } | null;
  if (toolName === 'calendar.create') {
    return `Added ${event?.title ?? 'event'}${event?.startsAt ? ` · ${new Date(event.startsAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : ''}`;
  }
  if (toolName === 'calendar.update') return `Updated ${event?.title ?? 'event'}`;
  if (toolName === 'calendar.delete') return `Deleted ${event?.title ?? 'event'}`;
  if (toolName === 'people.create') return `Added ${event?.displayName ?? 'person'}`;
  return 'Done';
}

function uiEffectFrom(output: unknown): CasaUiEffect | null {
  if (!output || typeof output !== 'object' || !('effect' in output)) return null;
  const effect = (output as { effect?: unknown }).effect;
  if (!effect || typeof effect !== 'object' || (effect as { type?: unknown }).type !== 'navigate')
    return null;
  return effect as CasaUiEffect;
}

export class CasaAssistant {
  constructor(
    private readonly provider: AIProvider | null,
    private readonly services: ToolServices,
    private readonly confirmationSecret: string
  ) {}

  private async remember(context: CasaContext, role: 'user' | 'assistant', content: string) {
    await this.services.conversation?.append(context, role, content);
  }

  async handle(message: string, context: CasaContext): Promise<CasaBarResult> {
    if (!this.provider) return { status: 'clarification', message: 'AI is not configured yet.' };

    const previous = (await this.services.conversation?.recent(context, 10)) ?? [];
    await this.remember(context, 'user', message);
    const messages: AIMessage[] = [
      ...previous.map((turn) => ({ role: turn.role, content: turn.content }) as AIMessage),
      { role: 'user', content: message }
    ];
    const effects: CasaUiEffect[] = [];
    let lastData: unknown;
    let didWrite = false;
    const requestId = crypto.randomUUID();

    for (let step = 0; step < MAX_TOOL_STEPS; step += 1) {
      let decision: AIDecision;
      try {
        decision = await this.provider.next(messages, {
          householdTimezone: context.timezone,
          localNow: new Intl.DateTimeFormat('sv-SE', {
            timeZone: context.timezone,
            dateStyle: 'short',
            timeStyle: 'medium'
          }).format(new Date()),
          tools: assistantTools
        });
      } catch {
        const response = didWrite
          ? 'Casa completed part of that request, but the AI response failed before I could finish. Review the result before retrying.'
          : 'Casa AI is temporarily unavailable. No changes were made. Try again shortly.';
        await this.remember(context, 'assistant', response);
        return { status: 'clarification', message: response, data: lastData, effects, didWrite };
      }

      if (decision.kind === 'clarification') {
        await this.remember(context, 'assistant', decision.question);
        return { status: 'clarification', message: decision.question, effects };
      }

      if (decision.kind === 'final') {
        await this.remember(context, 'assistant', decision.message);
        return { status: 'ok', message: decision.message, data: lastData, effects, didWrite };
      }

      const tool = getCasaTool(decision.toolName);
      if (!tool || !tool.allowedSources.includes('assistant')) {
        const response = 'I cannot do that in Casa yet.';
        await this.remember(context, 'assistant', response);
        return { status: 'clarification', message: response, effects };
      }

      try {
        const input = tool.inputSchema.parse(decision.input);
        if (tool.confirmation === 'always') {
          const token = await issueConfirmation(this.confirmationSecret, context, tool.name, input);
          const response = `Confirm ${tool.name.replace('.', ' ')}?`;
          await this.remember(context, 'assistant', response);
          return { status: 'confirmation', message: response, confirmationToken: token, effects };
        }

        const executionContext: ToolExecutionContext = {
          ...context,
          source: 'assistant',
          requestId
        };
        const output = await executeCasaTool(tool.name, input, executionContext, this.services);
        lastData = output;
        didWrite ||= tool.risk === 'reversible-write' || tool.risk === 'destructive';
        const effect = uiEffectFrom(output);
        if (effect) effects.push(effect);
        messages.push({ role: 'tool', toolName: tool.name, content: JSON.stringify(output) });
      } catch (error) {
        if (error instanceof ZodError) {
          const response = 'I need one more detail before I can do that.';
          await this.remember(context, 'assistant', response);
          return { status: 'clarification', message: response, effects };
        }
        throw error;
      }
    }

    const response = 'I could not complete that safely in one request. Please narrow it down.';
    await this.remember(context, 'assistant', response);
    return { status: 'clarification', message: response, effects };
  }

  async confirm(token: string, context: CasaContext): Promise<CasaBarResult> {
    const payload = await verifyConfirmation(this.confirmationSecret, context, token);
    const tool = getCasaTool(payload.tool);
    if (!tool || tool.confirmation !== 'always' || !tool.allowedSources.includes('assistant')) {
      throw new Error('Invalid confirmation tool');
    }
    const executionContext: ToolExecutionContext = {
      ...context,
      source: 'assistant',
      requestId: crypto.randomUUID(),
      confirmed: true
    };
    const output = await executeCasaTool(tool.name, payload.input, executionContext, this.services);
    const message = formatResult(tool.name, output);
    await this.remember(context, 'assistant', message);
    return { status: 'ok', message, data: output, didWrite: true };
  }
}
