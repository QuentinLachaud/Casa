import { execFileSync } from 'node:child_process';

const base = process.env.PR_BASE_SHA;
if (!base || !/^[a-f0-9]{40}$/.test(base)) throw new Error('Expected the reviewed PR base SHA.');
const changes = execFileSync('git', ['diff', '--name-status', '--no-renames', base, 'HEAD'], {
  encoding: 'utf8'
})
  .trim()
  .split('\n')
  .filter(Boolean)
  .map((line) => line.split('\t'));
const migrations = changes.filter(([, path]) => path.startsWith('migrations/'));
if (migrations.length) {
  if (migrations.some(([status, path]) => status !== 'A' || !/^migrations\/\d{4}_[a-z0-9_]+\.sql$/.test(path))) {
    throw new Error('Published migrations are immutable. Add a new numbered migration instead.');
  }
  const allowed = (path) =>
    path.startsWith('migrations/') ||
    path.startsWith('docs/') ||
    ['AGENTS.md', 'tests/migrations.test.ts', '.github/workflows/ci.yml', '.github/workflows/production-d1.yml', 'scripts/check-migration-pr.mjs', 'scripts/production-d1.mjs', 'scripts/production-d1.test.mjs'].includes(path);
  if (changes.some(([, path]) => !allowed(path))) {
    throw new Error('Production migrations must merge in a separate schema-only PR before dependent application code.');
  }
}
console.log('Migration PR separation check passed.');
