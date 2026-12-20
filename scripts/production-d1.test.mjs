import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkMigrationChanges } from './check-migration-pr.mjs';
import { assertPlannerSchema, assertTarget, pendingMigrations } from './production-d1.mjs';

const account = '5f9df396a4a83b123833cc4a4ccc5294';
const config = {
  name: 'casa',
  d1_databases: [
    {
      binding: 'DB',
      database_name: 'casa',
      database_id: '591da362-4162-44ce-93c2-b5754fe0886d',
      migrations_dir: 'migrations'
    }
  ]
};
const files = [
  '0000_initial.sql',
  '0001_brain_v1.sql',
  '0002_household_registry.sql',
  '0003_rota.sql',
  '0004_household_planner.sql'
];
test('fails closed for a different account, database or environment', () => {
  assert.doesNotThrow(() => assertTarget(config, account));
  assert.throws(() => assertTarget(config, 'other'));
  assert.throws(() => assertTarget({ ...config, env: {} }, account));
  assert.throws(() =>
    assertTarget(
      { ...config, d1_databases: [{ ...config.d1_databases[0], database_id: 'other' }] },
      account
    )
  );
  assert.throws(() => assertTarget({ ...config, d1_databases: [] }, account));
});

test('only allows an ordered prefix of immutable numbered migrations', () => {
  assert.deepEqual(pendingMigrations([...files].reverse(), files.slice(0, 4)), [files[4]]);
  assert.deepEqual(pendingMigrations(files, files), []);
  assert.throws(() => pendingMigrations(files, [files[1]]));
  assert.throws(() => pendingMigrations(files, [...files, '0005_unknown.sql']));
  assert.throws(() => pendingMigrations([...files, '0004_duplicate.sql'], []));
  assert.throws(() => pendingMigrations([...files, '../evil.sql'], []));
});

test('the planner ledger alone does not prove its tables exist', () => {
  const names = [
    'planner_groups',
    'planner_tasks',
    'planner_budget',
    'planner_rota_exceptions',
    'document_attachments'
  ];
  assert.doesNotThrow(() => assertPlannerSchema(names));
  assert.throws(() => assertPlannerSchema(names.slice(1)));
});

test('schema-only PRs allow additive migration files, reject mixed app changes and rewrites', () => {
  const migration = ['A', 'migrations/0004_household_planner.sql'];
  assert.doesNotThrow(() => checkMigrationChanges([migration, ['M', 'tests/migrations.test.ts']]));
  assert.doesNotThrow(() => checkMigrationChanges([['M', 'src/App.tsx']]));
  assert.throws(() => checkMigrationChanges([migration, ['M', 'worker/routes/api.ts']]));
  assert.throws(() => checkMigrationChanges([['M', 'migrations/0000_initial.sql']]));
  assert.throws(() => checkMigrationChanges([['D', 'migrations/0003_rota.sql']]));
  assert.throws(() => checkMigrationChanges([['A', 'migrations/unreviewed.sql']]));
});
