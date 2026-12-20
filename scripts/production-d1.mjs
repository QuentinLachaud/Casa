import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const accountId = '5f9df396a4a83b123833cc4a4ccc5294';
const databaseId = '591da362-4162-44ce-93c2-b5754fe0886d';
const plannerTables = [
  'document_attachments',
  'planner_budget',
  'planner_groups',
  'planner_rota_exceptions',
  'planner_tasks'
];

export function assertTarget(config, account) {
  const databases = config.d1_databases;
  if (
    account !== accountId ||
    config.name !== 'casa' ||
    config.env !== undefined ||
    !Array.isArray(databases) ||
    databases.length !== 1 ||
    databases[0].binding !== 'DB' ||
    databases[0].database_name !== 'casa' ||
    databases[0].database_id !== databaseId ||
    databases[0].migrations_dir !== 'migrations'
  ) {
    throw new Error('Unexpected production database configuration. Refusing to migrate.');
  }
}

export function pendingMigrations(files, applied) {
  const sorted = [...files].sort();
  const numbers = sorted.map((name) => name.slice(0, 4));
  if (
    !sorted.length ||
    sorted.some((name) => !/^\d{4}_[a-z0-9_]+\.sql$/.test(name)) ||
    new Set(numbers).size !== sorted.length ||
    !Array.isArray(applied) ||
    applied.length > sorted.length ||
    applied.some((name, index) => name !== sorted[index])
  ) {
    throw new Error('Migration ledger is not an exact prefix of reviewed migrations.');
  }
  return sorted.slice(applied.length);
}

export function assertPlannerSchema(names) {
  if (plannerTables.some((name) => !names.includes(name))) {
    throw new Error('Planner migration ledger exists but expected tables are missing.');
  }
}

async function main() {
  if (
    process.env.GITHUB_REPOSITORY !== 'QuentinLachaud/Casa' ||
    process.env.GITHUB_REF !== 'refs/heads/main' ||
    process.env.GITHUB_REF_PROTECTED !== 'true' ||
    !['push', 'workflow_dispatch'].includes(process.env.GITHUB_EVENT_NAME ?? '')
  ) {
    throw new Error('Production D1 migration requires a protected main workflow.');
  }
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new Error('Production D1 environment secret is not configured.');
  const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
  assertTarget(config, process.env.CLOUDFLARE_ACCOUNT_ID);
  const entries = readdirSync('migrations', { withFileTypes: true });
  if (entries.some((entry) => !entry.isFile() || !entry.name.endsWith('.sql'))) {
    throw new Error('Unexpected entry in migration directory.');
  }
  const files = entries.map((entry) => entry.name);
  const root =
    'https://api.cloudflare.com/client/v4/accounts/' + accountId + '/d1/database/' + databaseId;

  // Never print raw Cloudflare responses, tokens or production records to public CI logs.
  async function api(path, sql) {
    const response = await fetch(root + path, {
      method: sql ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: sql ? JSON.stringify({ sql }) : undefined,
      signal: AbortSignal.timeout(30000)
    });
    const body = await response.json();
    if (!response.ok || body.success !== true) {
      throw new Error('Cloudflare D1 request failed (HTTP ' + response.status + ').');
    }
    return body.result;
  }

  async function query(sql) {
    const result = await api('/query', sql);
    if (
      !Array.isArray(result) ||
      result.length !== 1 ||
      !result[0].success ||
      !Array.isArray(result[0].results)
    ) {
      throw new Error('Could not verify production schema metadata.');
    }
    return result[0].results;
  }

  async function ledger() {
    const rows = await query('SELECT name FROM d1_migrations ORDER BY id');
    return rows.map((row) => row.name);
  }

  function wrangler(args) {
    const result = spawnSync('./node_modules/.bin/wrangler', args, {
      encoding: 'utf8',
      maxBuffer: 1024 * 1024,
      timeout: 300000
    });
    if (result.error || result.status !== 0) {
      throw new Error(
        'Wrangler ' + args.slice(0, 3).join(' ') + ' failed. No raw production output logged.'
      );
    }
    return result.stdout;
  }

  const metadata = await api('');
  if (metadata.uuid !== databaseId || metadata.name !== 'casa') {
    throw new Error('Cloudflare returned a different database. Refusing to migrate.');
  }
  const before = await ledger();
  const pending = pendingMigrations(files, before);
  if (before.length < 4) {
    throw new Error(
      'Existing Casa production migrations 0000–0003 are not all recorded. Investigate before proceeding.'
    );
  }
  console.log(
    'Verified Casa production database. Pending migrations: ' + (pending.join(', ') || 'none')
  );

  if (pending.length) {
    const recovery = await api('/time_travel/bookmark');
    if (typeof recovery?.bookmark !== 'string' || !/^[a-f0-9-]{16,128}$/i.test(recovery.bookmark)) {
      throw new Error('Could not verify a Time Travel recovery bookmark. No migration applied.');
    }
    console.log('Verified recovery bookmark: ' + recovery.bookmark);
    console.log('Recovery timestamp (UTC): ' + new Date().toISOString());
    wrangler(['d1', 'migrations', 'apply', 'casa', '--remote']);
  }

  const after = await ledger();
  if (pendingMigrations(files, after).length) {
    throw new Error('Unapplied migrations remain. Do not deploy dependent code.');
  }
  if (after.includes('0004_household_planner.sql')) {
    const rows = await query("SELECT name FROM sqlite_master WHERE type = 'table'");
    assertPlannerSchema(rows.map((row) => row.name));
  }
  console.log('Verified all reviewed migrations applied; required planner tables present.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : 'Production migration failed.');
    process.exitCode = 1;
  });
}
