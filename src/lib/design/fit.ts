// Fits poster text to its box before it is drawn, the way NEO's engine shrinks a title until
// it keeps to its lines: words are measured with the real advance widths of the fonts.
import { GLYPHS, WIDTHS, type FontKey } from "./widths";

const INDEX = new Map<string, number>([...GLYPHS].map((c, i) => [c, i]));

export type Word = { text: string; em: boolean };
export type Line = Word[];
export type Fitted = { size: number; lines: Line[]; width: number };

/** Width of a text in pixels at a font size; letterSpacing in em. */
export function measure(text: string, font: FontKey, size: number, letterSpacing = 0) {
  const table = WIDTHS[font];
  let units = 0;
  let n = 0;
  for (const ch of text) {
    const i = INDEX.get(ch);
    units += i === undefined ? 620 : table[i];
    n++;
  }
  return (units / 1000) * size + letterSpacing * size * n;
}

/** "*Word* rest" → words, the starred ones marked to be shown in the highlight colour. */
export function words(text: string, upper = false): Word[] {
  const out: Word[] = [];
  const re = /\*([^*]+)\*|([^\s*]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const part = m[1] ?? m[2];
    for (const w of part.split(/\s+/).filter(Boolean)) out.push({ text: upper ? w.toLocaleUpperCase("bg") : w, em: m[1] !== undefined });
  }
  return out;
}

function wrap(list: Word[], maxWidth: number, font: FontKey, size: number, ls: number): Line[] | null {
  const space = measure(" ", font, size, ls);
  const lines: Line[] = [];
  let line: Line = [];
  let width = 0;
  for (const w of list) {
    const ww = measure(w.text, font, size, ls);
    if (ww > maxWidth) return null; // one word wider than the box: the size is too big
    const next = line.length ? width + space + ww : ww;
    if (line.length && next > maxWidth) {
      lines.push(line);
      line = [w];
      width = ww;
    } else {
      line.push(w);
      width = next;
    }
  }
  if (line.length) lines.push(line);
  return lines;
}

export function lineWidth(line: Line, font: FontKey, size: number, ls = 0) {
  return measure(line.map((w) => w.text).join(" "), font, size, ls);
}

/**
 * The biggest size (from `start` down to `min`, 5% at a time) at which the words keep to
 * `maxLines` lines of `maxWidth`. Lines are then balanced (similar lengths), as NEO's
 * `text-wrap: balance` does. At `min` the text is cut to `maxLines` lines.
 */
export function fit(
  text: string,
  o: { font: FontKey; start: number; min: number; maxWidth: number; maxLines: number; letterSpacing?: number; upper?: boolean; balance?: boolean },
): Fitted {
  const list = words(text, o.upper);
  const ls = o.letterSpacing ?? 0;
  if (!list.length) return { size: o.start, lines: [], width: 0 };
  let size = o.start;
  let lines: Line[] | null = null;
  for (let i = 0; i < 80; i++) {
    lines = wrap(list, o.maxWidth, o.font, size, ls);
    if (lines && lines.length <= o.maxLines) break;
    if (size <= o.min) break;
    size = Math.max(o.min, size * 0.95);
  }
  if (!lines) {
    // A single very long word: give it its own line at the smallest size.
    lines = list.map((w) => [w]);
  }
  if (lines.length > o.maxLines) lines = lines.slice(0, o.maxLines);
  if (o.balance !== false && lines.length > 1) {
    const count = lines.length;
    let best = lines;
    for (let w = o.maxWidth * 0.98; w > o.maxWidth * 0.45; w *= 0.98) {
      const t = wrap(list, w, o.font, size, ls);
      if (!t || t.length !== count) break;
      best = t;
    }
    lines = best;
  }
  const width = Math.max(...lines.map((l) => lineWidth(l, o.font, size, ls)));
  return { size: Math.round(size * 10) / 10, lines, width };
}

/** Height of fitted text at a line height (multiple of the size). */
export const blockHeight = (f: Fitted, lineHeight: number) => f.lines.length * f.size * lineHeight;
