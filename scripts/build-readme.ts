// Usage: npm run readme
// Rewrites README.md from profile.config.ts. Run it after changing the config.
import { writeFileSync } from 'node:fs';
import { config } from '../profile.config.ts';
import { readAssetLogo } from '../src/readme/badges.ts';
import { renderReadme } from '../src/readme/render.ts';

const rawBase = `https://raw.githubusercontent.com/${config.login}/${config.login}/${config.outputBranch}`;
writeFileSync(new URL('../README.md', import.meta.url), renderReadme(config, { rawBase, readLogo: readAssetLogo }));
console.log('README.md written');
