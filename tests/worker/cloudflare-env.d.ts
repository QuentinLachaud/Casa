export {};

declare module 'cloudflare:workers' {
  interface ProvidedEnv {
    DB: D1Database;
    BETTER_AUTH_SECRET: string;
    CASA_CONFIRMATION_SECRET: string;
    BETTER_AUTH_URL: string;
    APP_ORIGIN: string;
    TEST_MIGRATIONS: Array<{ name: string; queries: string[] }>;
  }
}
