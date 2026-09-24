import { z } from 'zod';
import {
  aiDecisionSchema,
  type AIDecision,
  type AIMessage,
  type AIProvider,
  type AIRequestContext
} from './provider';

const responseSchema = z.object({
  output: z.array(
    z.object({
      type: z.string(),
      content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional()
    })
  )
});

export class OpenAIProvider implements AIProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl = 'https://api.openai.com/v1'
  ) {}

  async next(messages: readonly AIMessage[], context: AIRequestContext): Promise<AIDecision> {
    const tools = context.tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: z.toJSONSchema(tool.inputSchema),
      risk: tool.risk,
      confirmation: tool.confirmation
    }));
    const instructions = [
      'You are Casa, the household operating-system brain.',
      'Return exactly one next decision: call one Casa tool, ask one concise clarification, or give the final user-facing answer.',
      'Use tools whenever household state or navigation is required. You may take several tool steps across repeated calls.',
      'Never invent database IDs, tool results, or successful actions. Tool observations in the transcript are authoritative.',
      'Prefer household.search before asking for an ID when the user refers to an existing thing by name.',
      'Use ui.navigate when the user asks to show, open, take them to, or navigate to something in Casa.',
      'Never claim a write succeeded until a tool observation confirms it.',
      `Household timezone: ${context.householdTimezone}. Current local datetime: ${context.localNow}.`,
      `Available tools: ${JSON.stringify(tools)}`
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
        text: {
          format: {
            type: 'json_schema',
            name: 'casa_decision',
            strict: true,
            schema: z.toJSONSchema(aiDecisionSchema)
          }
        }
      })
    });
    if (!response.ok) throw new Error(`AI provider failed with status ${response.status}`);
    const parsed = responseSchema.parse(await response.json());
    const text = parsed.output
      .flatMap((item) => item.content ?? [])
      .find((part) => part.type === 'output_text')?.text;
    if (!text) throw new Error('AI provider returned no structured output');
    return aiDecisionSchema.parse(JSON.parse(text));
  }
}
