import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function checkMigrationChanges(changes) {
  const migrations = changes.filter(([, path]) => path.startsWith('migrations/'));
  if (!migrations.length) return;
  if (
    migrations.some(
      ([status, path]) => status !== 'A' || !/^migrations\/\d{4}_[a-z0-9_]+\.sql$/.test(path)
    )
  ) {
    throw new Error('Published migrations are immutable. Add a new numbered migration instead.');
  }
  const allowed = (path) =>
    path.startsWith('migrations/') ||
    path.startsWith('docs/') ||
    [
      'AGENTS.md',
      'tests/migrations.test.ts',
      '.github/workflows/ci.yml',
      '.github/workflows/production-d1.yml',
      'scripts/check-migration-pr.mjs',
      'scripts/production-d1.mjs',
      'scripts/production-d1.test.mjs'
    ].includes(path);
  if (changes.some(([, path]) => !allowed(path))) {
    throw new Error(
      'Production migrations must merge in a separate schema-only PR before dependent application code.'
    );
  }
}

function main() {
  const base = process.env.PR_BASE_SHA;
  if (!base || !/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected the reviewed PR base SHA.');
  const fields = execFileSync(
    'git',
    ['diff', '--name-status', '-z', '--no-renames', base, 'HEAD'],
    {
      encoding: 'utf8'
    }
  ).split('\0');
  fields.pop();
  if (fields.length % 2 !== 0) throw new Error('Unexpected git diff format.');
  const changes = [];
  for (let i = 0; i < fields.length; i += 2) changes.push([fields[i], fields[i + 1]]);
  checkMigrationChanges(changes);
  console.log('Migration PR separation check passed.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
