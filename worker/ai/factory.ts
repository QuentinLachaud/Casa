import type { Env } from '../env';
import type { AIProvider } from './provider';
import { OpenAIProvider } from './openai';

export function createAIProvider(env: Env): AIProvider | null {
  if (!env.OPENAI_API_KEY) return null;
  return new OpenAIProvider(
    env.OPENAI_API_KEY,
    env.OPENAI_MODEL ?? 'gpt-5.6-luna',
    env.OPENAI_BASE_URL
  );
}
