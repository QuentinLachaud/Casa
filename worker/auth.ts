import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { betterAuth } from 'better-auth';
import type { Env } from './env';
import { createDb } from './db';
import * as schema from './db/schema';
import { createEmailProvider } from './email/provider';
import { CasaError } from './errors';

function normaliseOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function createAuth(
  env: Env,
  request?: Request,
  waitUntil?: (promise: Promise<unknown>) => void
) {
  const db = createDb(env);
  const email = createEmailProvider(env);
  const requestOrigin = request ? new URL(request.url).origin : null;
  const baseURL =
    requestOrigin ??
    normaliseOrigin(env.BETTER_AUTH_URL) ??
    normaliseOrigin(env.APP_ORIGIN) ??
    'http://localhost:5173';
  const trustedOrigins = Array.from(
    new Set(
      [
        requestOrigin,
        normaliseOrigin(env.APP_ORIGIN),
        normaliseOrigin(env.BETTER_AUTH_URL),
        baseURL
      ].filter((value): value is string => Boolean(value))
    )
  );
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET
          }
        }
      : undefined;

  const dispatch = (promise: Promise<void>) => {
    if (waitUntil) waitUntil(promise);
    else void promise;
  };

  return betterAuth({
    appName: 'Casa',
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins,
    database: drizzleAdapter(db, { provider: 'sqlite', schema }),
    advanced: { useSecureCookies: baseURL.startsWith('https://') },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      requireEmailVerification: false,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        dispatch(
          email.send({
            to: user.email,
            subject: 'Reset your Casa password',
            text: `Reset your Casa password: ${url}`,
            purpose: 'reset-password'
          })
        );
      }
    },
    emailVerification: {
      sendOnSignUp: email.configured,
      sendVerificationEmail: async ({ user, url }) => {
        dispatch(
          email.send({
            to: user.email,
            subject: 'Verify your Casa email',
            text: `Verify your Casa email: ${url}`,
            purpose: 'verify-email'
          })
        );
      }
    },
    ...(google ? { socialProviders: google } : {})
  });
}

export type CasaAuth = ReturnType<typeof createAuth>;

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export async function requireUser(request: Request, env: Env): Promise<AuthenticatedUser> {
  const session = await createAuth(env, request).api.getSession({ headers: request.headers });
  if (!session?.user) throw new CasaError('unauthorized', 'Sign in to continue.');
  return { id: session.user.id, email: session.user.email, name: session.user.name };
}
