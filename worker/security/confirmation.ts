import { z } from 'zod';
import type { CasaContext } from '../domain';

const payloadSchema = z.object({
  tool: z.string(),
  input: z.unknown(),
  userId: z.string(),
  householdId: z.string(),
  exp: z.number().int().positive()
});

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replaceAll('-', '+').replaceAll('_', '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function key(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function issueConfirmation(
  secret: string,
  context: CasaContext,
  tool: string,
  input: unknown,
  lifetimeSeconds = 300
): Promise<string> {
  const payload = JSON.stringify({
    tool,
    input,
    userId: context.userId,
    householdId: context.householdId,
    exp: Math.floor(Date.now() / 1000) + lifetimeSeconds
  });
  const payloadPart = toBase64Url(encoder.encode(payload));
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', await key(secret), encoder.encode(payloadPart))
  );
  return `${payloadPart}.${toBase64Url(signature)}`;
}

export async function verifyConfirmation(secret: string, context: CasaContext, token: string) {
  const [payloadPart, signaturePart, extra] = token.split('.');
  if (!payloadPart || !signaturePart || extra) throw new Error('Invalid confirmation');
  const valid = await crypto.subtle.verify(
    'HMAC',
    await key(secret),
    new Uint8Array(fromBase64Url(signaturePart)).buffer,
    encoder.encode(payloadPart)
  );
  if (!valid) throw new Error('Invalid confirmation');
  const payload = payloadSchema.parse(
    JSON.parse(new TextDecoder().decode(fromBase64Url(payloadPart)))
  );
  if (payload.exp < Math.floor(Date.now() / 1000)) throw new Error('Confirmation expired');
  if (payload.userId !== context.userId || payload.householdId !== context.householdId) {
    throw new Error('Confirmation context mismatch');
  }
  return payload;
}
