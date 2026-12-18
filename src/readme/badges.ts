import { readFileSync } from 'node:fs';
import type { Badge } from '../../profile.config.ts';

/** Returns the bytes of a logo file in assets/logos. */
export type LogoReader = (file: string) => Buffer;

export const readAssetLogo: LogoReader = (file) => readFileSync(new URL(`../../assets/logos/${file}`, import.meta.url));

/** Every badge shares this dark background; only the logo carries the brand colour. */
const BACKGROUND = '161b22';
const FILE_PREFIX = 'file:';

/**
 * github.com shows external images through its proxy (camo), whose address is about twice as long
 * as the original. Past roughly 8,190 characters the proxy answers 414 and the badge shows as a
 * broken image; measured on 2026-12-18, a 4,040-character badge address still worked and 4,100 did not.
 */
const MAX_URL_LENGTH = 3900;

/**
 * shields.io static badge address.
 *
 * Logos that shields.io does not ship (it follows simple-icons, which drops brands over time) are
 * embedded in the address itself as a base64 data URI, so the badge still does not depend on any
 * other host.
 */
export function badgeUrl(b: Badge, readLogo: LogoReader): string {
  // In a shields.io path "-" separates label and colour and "_" means a space, so both are doubled to stay literal.
  const label = encodeURIComponent(b.label.replaceAll('-', '--').replaceAll('_', '__').replaceAll(' ', '_'));
  const url = `https://img.shields.io/badge/${label}-${BACKGROUND}?style=for-the-badge&logo=${logoParam(b, readLogo)}`;
  if (url.length > MAX_URL_LENGTH) {
    throw new Error(`badge "${b.label}" is ${url.length} characters, too long for GitHub's image proxy (max ${MAX_URL_LENGTH}): use a smaller logo file`);
  }
  return url;
}

function logoParam(b: Badge, readLogo: LogoReader): string {
  if (!b.logo.startsWith(FILE_PREFIX)) return `${b.logo}${b.color ? `&logoColor=${b.color}` : ''}`;

  const file = b.logo.slice(FILE_PREFIX.length);
  const bytes = readLogo(file);
  if (!file.endsWith('.svg')) return `data:image/png;base64,${encodeURIComponent(bytes.toString('base64'))}`;

  // logoColor does not apply to an embedded logo, so the colour is written into the SVG.
  const svg = b.color ? bytes.toString('utf8').replace('<svg ', `<svg fill="#${b.color}" `) : bytes.toString('utf8');
  return `data:image/svg%2Bxml;base64,${encodeURIComponent(Buffer.from(svg).toString('base64'))}`;
}
