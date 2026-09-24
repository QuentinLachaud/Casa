import type { ConversationTurn, RequestContext } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';

export class ConversationService {
  constructor(private readonly repository: CasaRepository) {}

  async recent(context: RequestContext, limit = 12): Promise<ConversationTurn[]> {
    const rows = await this.repository.recentConversationTurns(
      context.householdId,
      context.userId,
      Math.min(Math.max(limit, 1), 24)
    );
    return rows.map((row) => ({
      role: row.role,
      content: row.content,
      createdAt: row.createdAt.toISOString()
    }));
  }

  async append(
    context: RequestContext,
    role: 'user' | 'assistant',
    content: string
  ): Promise<void> {
    const trimmed = content.trim();
    if (!trimmed) return;
    await this.repository.appendConversationTurn({
      id: crypto.randomUUID(),
      householdId: context.householdId,
      userId: context.userId,
      role,
      content: trimmed.slice(0, 4000),
      createdAt: new Date()
    });
  }
}
