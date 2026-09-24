import type { ToolExecutionContext } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';

export class AuditService {
  constructor(private readonly repository: CasaRepository) {}

  async record(
    context: ToolExecutionContext,
    toolName: string,
    status: 'success' | 'error',
    durationMs: number,
    errorName?: string | null
  ): Promise<void> {
    await this.repository.recordToolAudit({
      id: crypto.randomUUID(),
      householdId: context.householdId,
      userId: context.userId,
      requestId: context.requestId,
      source: context.source,
      toolName,
      status,
      errorName: errorName ?? null,
      durationMs: Math.max(0, Math.round(durationMs)),
      createdAt: new Date()
    });
  }
}
