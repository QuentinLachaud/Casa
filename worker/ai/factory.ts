import type { Env } from '../env';
import type { AIProvider } from './provider';
import { OpenAIProvider } from './openai';

export const DEFAULT_OPENAI_MODEL = 'gpt-5.6-luna';

export function resolveOpenAIModel(configured: string | undefined): string {
  const model = configured?.trim();
  if (!model || model === 'gpt-6-luna') return DEFAULT_OPENAI_MODEL;
  return model;
}

export function createAIProvider(env: Env): AIProvider | null {
  if (!env.OPENAI_API_KEY) return null;
  return new OpenAIProvider(
    env.OPENAI_API_KEY,
    resolveOpenAIModel(env.OPENAI_MODEL),
    env.OPENAI_BASE_URL
  );
}
