// Usage: node src/main.ts [--out <dir>]
// Needs GITHUB_TOKEN (contributions). PROFILE_STATS_TOKEN is optional (languages across private repositories).
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../profile.config.ts';
import { collectContributions } from './collect/contributions.ts';
import { collectRepoActivity } from './collect/languages.ts';
import { generate } from './generate.ts';

const DAY_MS = 86_400_000;

const outFlag = process.argv.indexOf('--out');
const outDir = (outFlag >= 0 && process.argv[outFlag + 1]) || 'dist';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.error('GITHUB_TOKEN is required');
  process.exit(1);
}
const statsToken = process.env.PROFILE_STATS_TOKEN;
const sinceIso = new Date(Date.now() - config.languages.windowDays * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');

try {
  const result = await generate({
    config,
    contributions: () => collectContributions(config.login, token),
    repoActivity: statsToken ? () => collectRepoActivity(statsToken, { sinceIso }) : null,
    log: (message) => console.log(message),
  });

  // Nothing is written until everything required has been generated, and other files in the
  // folder are left alone: that is how last run's language images survive a language failure.
  mkdirSync(outDir, { recursive: true });
  for (const [name, svg] of result.files) writeFileSync(join(outDir, name), svg);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `languages=${result.languages}\n`);
  console.log(`${result.files.size} files, languages=${result.languages}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'generation failed');
  process.exit(1);
}
