import type { AuthenticatedUser } from '../auth';
import type { RequestContext } from '../domain';
import type { CasaRepository } from '../repositories/casaRepository';
import type { EmailProvider } from '../email/provider';
import { inviteAcceptSchema, inviteCreateSchema } from './schemas';
import { CasaError } from '../errors';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return toBase64Url(digest);
}

export class InviteService {
  constructor(
    private readonly repository: CasaRepository,
    private readonly email: EmailProvider,
    private readonly baseUrl: string
  ) {}

  async create(context: RequestContext, raw: unknown) {
    const input = inviteCreateSchema.parse(raw);
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = toBase64Url(bytes);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.repository.createInvite({
      id: crypto.randomUUID(),
      householdId: context.householdId,
      tokenHash: await sha256(token),
      intendedEmail: input.intendedEmail?.toLowerCase() ?? null,
      expiresAt,
      createdByUserId: context.userId,
      now: new Date()
    });
    const inviteUrl = `${this.baseUrl.replace(/\/$/, '')}/invite/${encodeURIComponent(token)}`;
    if (input.intendedEmail && this.email.configured) {
      await this.email.send({
        to: input.intendedEmail,
        subject: 'Join your household in Casa',
        text: `Join your Casa household: ${inviteUrl}`,
        purpose: 'household-invite'
      });
    }
    return {
      expiresAt: expiresAt.toISOString(),
      delivery: this.email.configured && input.intendedEmail ? 'email' : 'development-link',
      inviteUrl: this.email.configured && input.intendedEmail ? null : inviteUrl
    };
  }

  async accept(user: AuthenticatedUser, raw: unknown) {
    const input = inviteAcceptSchema.parse(raw);
    const invite = await this.repository.inviteByHash(await sha256(input.token));
    if (!invite) throw new CasaError('invalid', 'Invitation is invalid.');
    if (invite.usedAt) throw new CasaError('conflict', 'Invitation has already been used.');
    if (invite.expiresAt <= new Date()) throw new CasaError('invalid', 'Invitation has expired.');
    if (invite.intendedEmail && invite.intendedEmail.toLowerCase() !== user.email.toLowerCase()) {
      throw new CasaError('forbidden', 'This invitation was sent to a different email address.');
    }
    await this.repository.acceptInvite({
      inviteId: invite.id,
      householdId: invite.householdId,
      userId: user.id,
      role: 'adult',
      now: new Date()
    });
    const existingPeople = await this.repository.listPeople(invite.householdId);
    if (!existingPeople.some((person) => person.linkedUserId === user.id)) {
      await this.repository.createPerson({
        id: crypto.randomUUID(),
        householdId: invite.householdId,
        linkedUserId: user.id,
        displayName: user.name,
        color: '#7A8FA6',
        now: new Date()
      });
    }
    return { joined: true, householdId: invite.householdId };
  }
}
