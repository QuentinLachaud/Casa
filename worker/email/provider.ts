import type { Env } from '../env';

export interface TransactionalEmail {
  to: string;
  subject: string;
  text: string;
  purpose: 'verify-email' | 'reset-password' | 'household-invite';
}

export interface EmailProvider {
  readonly configured: boolean;
  send(message: TransactionalEmail): Promise<void>;
}

function maskedEmail(value: string): string {
  const [local, domain] = value.split('@');
  if (!domain) return 'invalid-address';
  return `${local.slice(0, 2)}***@${domain}`;
}

class DevelopmentEmailProvider implements EmailProvider {
  readonly configured = false;

  async send(message: TransactionalEmail): Promise<void> {
    console.info(
      JSON.stringify({
        event: 'email_skipped',
        provider: 'development',
        purpose: message.purpose,
        recipient: maskedEmail(message.to)
      })
    );
  }
}

export function createEmailProvider(_env: Env): EmailProvider {
  // Production providers intentionally plug in here. Local development remains functional
  // without silently leaking verification/reset/invitation tokens to logs.
  return new DevelopmentEmailProvider();
}
