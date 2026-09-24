export interface Env {
  DB: D1Database;
  BETTER_AUTH_SECRET: string;
  CASA_CONFIRMATION_SECRET?: string;
  BETTER_AUTH_URL?: string;
  APP_ORIGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
  OPENAI_BASE_URL?: string;
  EMAIL_PROVIDER?: string;
  EMAIL_FROM?: string;
}
