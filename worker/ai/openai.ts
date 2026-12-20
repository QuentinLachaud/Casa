import { z } from 'zod';
import {
  aiDecisionSchema,
  type AIDecision,
  type AIMessage,
  type AIProvider,
  type AIRequestContext
} from './provider';

const FINAL_FUNCTION = 'casa_respond';
const CLARIFICATION_FUNCTION = 'casa_clarify';

const responseSchema = z.object({
  output: z.array(
    z
      .object({
        type: z.string(),
        name: z.string().optional(),
        arguments: z.string().optional()
      })
      .passthrough()
  )
});

function wireToolName(name: string): string {
  return `casa_${name.replace(/[^A-Za-z0-9_-]/g, '_')}`;
}

function parametersFor(
  schema: AIRequestContext['tools'][number]['inputSchema']
): Record<string, unknown> {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

export class OpenAIProvider implements AIProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl = 'https://api.openai.com/v1'
  ) {}

  async next(messages: readonly AIMessage[], context: AIRequestContext): Promise<AIDecision> {
    const canonicalByWireName = new Map<string, string>();
    const tools = context.tools.map((tool) => {
      const name = wireToolName(tool.name);
      if (canonicalByWireName.has(name)) throw new Error(`Duplicate AI tool wire name: ${name}`);
      canonicalByWireName.set(name, tool.name);
      return {
        type: 'function' as const,
        name,
        description: `${tool.description} Risk: ${tool.risk}. Confirmation: ${tool.confirmation}.`,
        parameters: parametersFor(tool.inputSchema),
        strict: false
      };
    });

    tools.push(
      {
        type: 'function',
        name: FINAL_FUNCTION,
        description:
          'Return the concise final answer after required Casa observations are available. Never claim an unconfirmed action succeeded.',
        parameters: {
          type: 'object',
          properties: { message: { type: 'string' } },
          required: ['message'],
          additionalProperties: false
        },
        strict: true
      },
      {
        type: 'function',
        name: CLARIFICATION_FUNCTION,
        description:
          'Ask one concise question only when missing information materially changes the action or its safety.',
        parameters: {
          type: 'object',
          properties: { question: { type: 'string' } },
          required: ['question'],
          additionalProperties: false
        },
        strict: true
      }
    );

    const instructions = [
      'You are Casa, the household operating-system brain. Choose exactly one provided function as the next decision.',
      'Use Casa capabilities whenever household state, household data, or navigation is required.',
      'The input is a JSON transcript. role="tool" entries are authoritative observations from prior Casa capability calls.',
      'Never invent IDs, household state, tool results, or successful actions.',
      'Prefer household search before clarification when an existing thing is referenced by name.',
      'For rota update or delete requests, if the user identifies an existing responsibility by title, day, time or assignee rather than an internal ID, call rota.list first and resolve the matching item. Ask only if multiple plausible items remain, and never ask the user for an internal rota ID.',
      'For tasks, shopping, plans and assets, use task.list or planner.groups to resolve names and latest revisions before updates. Never ask for an internal ID or invent a revision. Resolve assignees via people.list. Only complete or archive items the user actually identifies.',
      'Use planner.schedule for dated rota and handover requests; keep the weekly template unchanged unless the user asks for a permanent change.',
      'Use planner.costs for recorded cost estimates and distinguish these from actual spending. Never invent prices, due dates, or completed actions.',
      'Use casa_respond only when you can answer from authoritative observations or no Casa data is required.',
      'Use casa_clarify only when one missing detail materially changes the action or its safety.',
      `Household timezone: ${context.householdTimezone}. Current local datetime: ${context.localNow}.`
    ].join('\n');

    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/responses`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.model,
        instructions,
        input: JSON.stringify(messages),
        store: false,
        reasoning: { effort: 'none' },
        max_output_tokens: 800,
        tools,
        tool_choice: 'required',
        parallel_tool_calls: false
      })
    });

    if (!response.ok) throw new Error(`AI provider failed with status ${response.status}`);

    const parsed = responseSchema.parse(await response.json());
    const call = parsed.output.find(
      (item) => item.type === 'function_call' && item.name && item.arguments
    );
    if (!call?.name || !call.arguments)
      throw new Error('AI provider returned no function decision');

    let input: unknown;
    try {
      input = JSON.parse(call.arguments);
    } catch {
      throw new Error('AI provider returned invalid function arguments');
    }

    if (call.name === FINAL_FUNCTION) {
      const { message } = z.object({ message: z.string().min(1).max(1000) }).parse(input);
      return aiDecisionSchema.parse({ kind: 'final', message });
    }

    if (call.name === CLARIFICATION_FUNCTION) {
      const { question } = z.object({ question: z.string().min(1).max(240) }).parse(input);
      return aiDecisionSchema.parse({ kind: 'clarification', question });
    }

    const toolName = canonicalByWireName.get(call.name);
    if (!toolName) throw new Error(`AI provider requested unknown function: ${call.name}`);
    return aiDecisionSchema.parse({ kind: 'tool', toolName, input });
  }
}
