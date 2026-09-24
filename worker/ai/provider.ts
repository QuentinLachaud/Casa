import { z } from 'zod';
import type { CasaTool } from '../tools/registry';

export const aiDecisionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('tool'), toolName: z.string(), input: z.unknown() }),
  z.object({ kind: z.literal('final'), message: z.string().min(1).max(1000) }),
  z.object({ kind: z.literal('clarification'), question: z.string().min(1).max(240) })
]);

export type AIDecision = z.infer<typeof aiDecisionSchema>;

export interface AIMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolName?: string;
}

export interface AIRequestContext {
  householdTimezone: string;
  localNow: string;
  tools: readonly CasaTool[];
}

export interface AIProvider {
  next(messages: readonly AIMessage[], context: AIRequestContext): Promise<AIDecision>;
}
