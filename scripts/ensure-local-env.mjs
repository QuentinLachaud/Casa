import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

const hasInjectedAuth =
  process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_URL && process.env.APP_ORIGIN;

if (!hasInjectedAuth && !existsSync('.dev.vars') && !existsSync('.env')) {
  const secret = randomBytes(32).toString('hex');
  const content = [
    `BETTER_AUTH_SECRET=${secret}`,
    'BETTER_AUTH_URL=http://localhost:5173',
    'APP_ORIGIN=http://localhost:5173',
    ...(process.env.GOOGLE_CLIENT_ID ? [`GOOGLE_CLIENT_ID=${process.env.GOOGLE_CLIENT_ID}`] : []),
    ...(process.env.GOOGLE_CLIENT_SECRET
      ? [`GOOGLE_CLIENT_SECRET=${process.env.GOOGLE_CLIENT_SECRET}`]
      : []),
    'EMAIL_PROVIDER=development',
    ''
  ].join('\n');
  writeFileSync('.dev.vars', content, { mode: 0o600 });
  console.log('Created .dev.vars for local Casa development.');
}
