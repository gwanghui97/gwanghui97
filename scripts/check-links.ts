// Usage: npm run check:links [-- --skip-raw]
// Fetches every image address in README.md. A badge must also contain its logo.
// --skip-raw leaves out the generated images, for use before they have been published.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CONCURRENCY = 4;
const TIMEOUT_MS = 20_000;

/** Addresses in src and srcset attributes, in order of first appearance. */
export function extractUrls(markdown: string): string[] {
  const urls = new Set<string>();
  for (const match of markdown.matchAll(/\b(?:src|srcset)="([^"]+)"/g)) urls.add(match[1]);
  return [...urls];
}

/** Returns null when the image is fine, otherwise what is wrong with it. */
async function problemWith(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status !== 200) return `HTTP ${res.status}`;
    // shields.io answers 200 even for an unknown logo; the logo shows up as an <image> element.
    if (new URL(url).hostname === 'img.shields.io' && !(await res.text()).includes('<image')) return 'badge has no logo';
    return null;
  } catch (error) {
    return error instanceof Error ? error.name : 'request failed';
  }
}

async function main(): Promise<void> {
  const skipRaw = process.argv.includes('--skip-raw');
  const urls = extractUrls(readFileSync(new URL('../README.md', import.meta.url), 'utf8')).filter(
    (url) => !(skipRaw && new URL(url).hostname === 'raw.githubusercontent.com'),
  );

  const failures: string[] = [];
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++];
      // One retry: an occasional 429 or timeout from a badge host is not a broken link.
      const problem = (await problemWith(url)) && (await problemWith(url));
      if (problem) failures.push(`${problem}  ${url.slice(0, 110)}`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  if (failures.length > 0) {
    console.error(`FAILED ${failures.length}/${urls.length}`);
    for (const failure of failures) console.error(`  ${failure}`);
    process.exit(1);
  }
  console.log(`OK ${urls.length}/${urls.length}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
