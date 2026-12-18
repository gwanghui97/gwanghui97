import type { ProfileConfig } from '../profile.config.ts';
import { computeStats } from './stats/contributions.ts';
import { languageShares } from './stats/languages.ts';
import { renderBanner } from './svg/banner.ts';
import { renderHero } from './svg/hero.ts';
import { renderLanguages } from './svg/languages.ts';
import { renderTyping, resolveTypingLines } from './svg/typing.ts';
import type { ContributionData, Layout, RepoScan, Theme } from './types.ts';

export type LanguagesStatus = 'ok' | 'failed' | 'disabled';

export interface GenerateDeps {
  config: ProfileConfig;
  contributions: () => Promise<ContributionData>;
  /** null when there is no token to read repositories with. */
  repoActivity: (() => Promise<RepoScan>) | null;
  log: (message: string) => void;
}

const THEMES: readonly Theme[] = ['dark', 'light'];
const LAYOUTS: readonly Layout[] = ['wide', 'narrow'];

/** The only error texts allowed into the log: produced by graphql(), which never quotes API output. */
const SAFE_API_ERROR = /^GitHub API (HTTP \d{3}|error: [A-Z_]+)$/;

/**
 * Builds every image as file name -> SVG text.
 *
 * Contributions are required: if they cannot be fetched this rejects and nothing is produced.
 * Languages are optional: on any problem their files are simply left out (so the caller keeps the
 * previous ones) and the status says why.
 */
export async function generate(deps: GenerateDeps): Promise<{ files: Map<string, string>; languages: LanguagesStatus }> {
  const { config } = deps;
  const data = await deps.contributions();
  const stats = computeStats(data);
  const typingLines = resolveTypingLines(config.typingLines, stats);

  const files = new Map<string, string>();
  for (const theme of THEMES) {
    files.set(`banner-${theme}.svg`, renderBanner(config.displayName, { theme }));
    files.set(`typing-${theme}.svg`, renderTyping(typingLines, { theme }));
    for (const layout of LAYOUTS) {
      files.set(`hero-${theme}-${layout}.svg`, renderHero(stats, data.lastYear.days, { theme, layout, levels: config.levels, snake: config.snake }));
    }
  }

  const languages = await addLanguages(deps, files);
  return { files, languages };
}

async function addLanguages(deps: GenerateDeps, files: Map<string, string>): Promise<LanguagesStatus> {
  const { config, log } = deps;
  if (!config.languages.enabled) {
    log('languages: disabled');
    return 'disabled';
  }
  if (!deps.repoActivity) {
    log('languages: failed (no token)');
    return 'failed';
  }

  let scan: RepoScan;
  try {
    scan = await deps.repoActivity();
  } catch (error) {
    log('languages: failed (api error)');
    // The message could quote a private repository, so only known-safe texts are passed on.
    if (error instanceof Error && SAFE_API_ERROR.test(error.message)) log(`languages: cause: ${error.message}`);
    return 'failed';
  }

  // A count only, never which ones.
  if (scan.unreadable > 0) log(`languages: ${scan.unreadable} of ${scan.scanned} repositories could not be read with this token and were left out`);
  // A token without read permission still reads public repositories. Shares drawn from those alone
  // would be a wrong picture published as if it were right, so this counts as a failure.
  if (scan.unreadable * 2 > scan.scanned) {
    log('languages: failed (token cannot read most repositories)');
    return 'failed';
  }

  const shares = languageShares(scan.repos, { top: config.languages.top, ignore: config.languages.ignore });
  if (shares.length === 0) {
    log('languages: failed (no data)');
    return 'failed';
  }
  for (const theme of THEMES) {
    for (const layout of LAYOUTS) files.set(`languages-${theme}-${layout}.svg`, renderLanguages(shares, { theme, layout }));
  }
  log('languages: ok');
  return 'ok';
}
