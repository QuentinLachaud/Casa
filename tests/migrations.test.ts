import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';

function applyAllMigrations(db: Database.Database) {
  const directory = path.resolve('migrations');
  const migrations = fs
    .readdirSync(directory)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  for (const migration of migrations) {
    db.exec(fs.readFileSync(path.join(directory, migration), 'utf8'));
  }
}

describe('D1 migrations', () => {
  it('apply cleanly in order to an empty SQLite database and enforce key constraints', () => {
    const db = new Database(':memory:');
    applyAllMigrations(db);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all()
      .map((row) => (row as { name: string }).name);
    expect(tables).toEqual(
      expect.arrayContaining([
        'user',
        'households',
        'people',
        'calendar_events',
        'calendar_event_people',
        'rota_items',
        'rota_item_people',
        'casa_conversation_turns',
        'casa_tool_audit',
        'planner_tasks',
        'planner_groups',
        'planner_budget',
        'planner_rota_exceptions',
        'document_attachments'
      ])
    );

    const now = Date.now();
    db.prepare(
      'INSERT INTO user (id,name,email,email_verified,created_at,updated_at) VALUES (?,?,?,?,?,?)'
    ).run('u', 'Q', 'q@example.com', 1, now, now);
    db.prepare(
      'INSERT INTO households (id,name,timezone,locale,created_at,updated_at) VALUES (?,?,?,?,?,?)'
    ).run('h', 'Home', 'Europe/London', 'en-GB', now, now);
    expect(() =>
      db
        .prepare(
          'INSERT INTO calendar_events (id,household_id,title,starts_at,ends_at,all_day,created_by_user_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)'
        )
        .run('e', 'h', 'Bad', 200, 100, 0, 'u', now, now)
    ).toThrow();
    expect(() =>
      db
        .prepare(
          'INSERT INTO rota_items (id,household_id,title,start_minute,duration_minutes,color,weekdays_json,created_by_user_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)'
        )
        .run('r', 'h', 'Bad rota', 1500, 60, '#5B7CFA', '[0]', 'u', now, now)
    ).toThrow();
    db.close();
  });
});
