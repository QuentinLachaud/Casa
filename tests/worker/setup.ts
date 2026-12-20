import { env as cloudflareEnv } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import type { Env } from '../../worker/env';
import { beforeEach } from 'vitest';

type TestEnv = Env & { TEST_MIGRATIONS: Array<{ name: string; queries: string[] }> };
const env = cloudflareEnv as unknown as TestEnv;

beforeEach(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  await env.DB.exec(`
    PRAGMA foreign_keys = OFF;
    DELETE FROM document_attachments;
    DELETE FROM planner_rota_exceptions;
    DELETE FROM planner_tasks;
    DELETE FROM planner_groups;
    DELETE FROM planner_budget;
    DELETE FROM casa_tool_audit;
    DELETE FROM casa_conversation_turns;
    DELETE FROM calendar_event_people;
    DELETE FROM calendar_events;
    DELETE FROM household_invites;
    DELETE FROM people;
    DELETE FROM household_memberships;
    DELETE FROM households;
    DELETE FROM verification;
    DELETE FROM session;
    DELETE FROM account;
    DELETE FROM user;
    PRAGMA foreign_keys = ON;
  `);
});
