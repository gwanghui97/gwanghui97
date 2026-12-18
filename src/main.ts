// Usage: node src/main.ts [--out <dir>]
// Needs GITHUB_TOKEN (contributions). PROFILE_STATS_TOKEN is optional (languages across private repositories).
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config } from '../profile.config.ts';
import type { ProfileConfig } from '../profile.config.ts';
import { collectContributions } from './collect/contributions.ts';
import { collectRepoActivity } from './collect/languages.ts';
import { generate } from './generate.ts';
import type { ContributionData, RepoActivity } from './types.ts';

const DAY_MS = 86_400_000;

export interface RunOptions {
  /** Command-line arguments after the script name. */
  argv: string[];
  env: Record<string, string | undefined>;

  // Everything below defaults to the real thing; tests replace it to run without the network.
  config?: ProfileConfig;
  collect?: {
    contributions: (login: string, token: string) => Promise<ContributionData>;
    repoActivity: (token: string, o: { sinceIso: string }) => Promise<RepoActivity[]>;
  };
  /** Current time, in milliseconds. */
  now?: number;
  out?: (line: string) => void;
  err?: (line: string) => void;
}

/** Generates the images into the output folder. Returns the process exit code. */
export async function run(o: RunOptions): Promise<number> {
  const cfg = o.config ?? config;
  const collect = o.collect ?? { contributions: collectContributions, repoActivity: collectRepoActivity };
  const out = o.out ?? ((line: string) => console.log(line));
  const err = o.err ?? ((line: string) => console.error(line));

  const outFlag = o.argv.indexOf('--out');
  const outDir = (outFlag >= 0 && o.argv[outFlag + 1]) || 'dist';

  const token = o.env.GITHUB_TOKEN;
  if (!token) {
    err('GITHUB_TOKEN is required');
    return 1;
  }
  const statsToken = o.env.PROFILE_STATS_TOKEN;
  const sinceIso = new Date((o.now ?? Date.now()) - cfg.languages.windowDays * DAY_MS).toISOString().replace(/\.\d{3}Z$/, 'Z');

  try {
    const result = await generate({
      config: cfg,
      contributions: () => collect.contributions(cfg.login, token),
      repoActivity: statsToken ? () => collect.repoActivity(statsToken, { sinceIso }) : null,
      log: out,
    });

    // Nothing is written until everything required has been generated, and other files in the
    // folder are left alone: that is how last run's language images survive a language failure.
    mkdirSync(outDir, { recursive: true });
    for (const [name, svg] of result.files) writeFileSync(join(outDir, name), svg);
    if (o.env.GITHUB_OUTPUT) appendFileSync(o.env.GITHUB_OUTPUT, `languages=${result.languages}\n`);
    out(`${result.files.size} files, languages=${result.languages}`);
    return 0;
  } catch (error) {
    err(error instanceof Error ? error.message : 'generation failed');
    return 1;
  }
}

// Only when run as a program, not when a test imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run({ argv: process.argv.slice(2), env: process.env });
}
