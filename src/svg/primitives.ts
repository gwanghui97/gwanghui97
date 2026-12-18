// System fonts only: an SVG shown through <img> cannot load web fonts.
export const FONT_SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI','Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";
export const FONT_MONO = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace";

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapes text for use in SVG text nodes and attribute values. */
export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (ch) => ENTITIES[ch]);
}

/** 7280 -> '7,280' */
export function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

/** Rounds to `digits` decimals and drops trailing zeros (as a number, so it prints short). */
export function round(n: number, digits: number): number {
  return Number(n.toFixed(digits));
}

/**
 * Rough rendered width of `text` in a sans-serif system font.
 * There is no text measurement without a browser, so layout that depends on text width
 * (shrinking a long number, wrapping a legend) uses these per-character ratios.
 */
export function estimateWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const ch of text) {
    if (ch.codePointAt(0)! >= 0x1100) em += 1.0;          // Hangul, CJK, emoji
    else if (ch >= '0' && ch <= '9') em += 0.6;
    else if (ch >= 'A' && ch <= 'Z') em += 0.68;
    else if (ch === ' ' || ch === ',' || ch === '.') em += 0.3;
    else em += 0.56;
  }
  return em * fontSize;
}

export function svgDoc(o: { width: number; height: number; title: string; css?: string; body: string }): string {
  const title = esc(o.title);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${o.width}" height="${o.height}" viewBox="0 0 ${o.width} ${o.height}" role="img" aria-label="${title}">` +
    `<title>${title}</title>` +
    (o.css ? `<style>${o.css}</style>` : '') +
    o.body +
    '</svg>'
  );
}
