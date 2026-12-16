// Whether a logo can be read where it stands. The check looks at the logo's own outline (its
// pixels next to transparency) against the real pixels of the poster under it: the inside of a
// logo is the brand's own design, but its outline is what melts into a background.
import type { Pixels } from "./png";

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  LIN[i] = v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
export const relLum = (r: number, g: number, b: number) => 0.2126 * LIN[r] + 0.7152 * LIN[g] + 0.0722 * LIN[b];
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** An outline pixel stands out from the background at this contrast or more. */
export const EDGE_CONTRAST = 2.4;
/** A logo reads when this share of its outline stands out. */
export const READS = 0.82;

/**
 * The logo's true colours and transparency, from the same logo drawn on black and on white
 * (whatever the renderer does with transparency).
 */
export function matte(onBlack: Pixels, onWhite: Pixels): Pixels {
  const { width, height } = onBlack;
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    const diff = (onWhite.data[o] - onBlack.data[o] + onWhite.data[o + 1] - onBlack.data[o + 1] + onWhite.data[o + 2] - onBlack.data[o + 2]) / 3;
    const a = Math.max(0, Math.min(1, 1 - diff / 255));
    out[o + 3] = Math.round(a * 255);
    if (a > 0.02) for (let c = 0; c < 3; c++) out[o + c] = Math.max(0, Math.min(255, Math.round(onBlack.data[o + c] / a)));
  }
  return { width, height, data: out };
}

/** The logo's outline: solid pixels with a clear (transparent) pixel within two pixels, or at the edge. */
export function outline(logo: Pixels): number[] {
  const { width: w, height: h, data } = logo;
  const alpha = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : data[(y * w + x) * 4 + 3]);
  const edge: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (alpha(x, y) < 128) continue;
      let open = false;
      for (let dy = -2; dy <= 2 && !open; dy++) for (let dx = -2; dx <= 2 && !open; dx++) if (alpha(x + dx, y + dy) < 64) open = true;
      if (open) edge.push(y * w + x);
    }
  return edge;
}

/** The share of the outline that stands out, against a background luminance at each logo pixel. */
export function outlineReads(logo: Pixels, edge: number[], bgLum: (x: number, y: number) => number, fill?: [number, number, number]) {
  if (!edge.length) return 1;
  const w = logo.width;
  let ok = 0;
  for (const i of edge) {
    const o = i * 4;
    const l = fill ? relLum(fill[0], fill[1], fill[2]) : relLum(logo.data[o], logo.data[o + 1], logo.data[o + 2]);
    if (ratio(l, bgLum(i % w, Math.floor(i / w))) >= EDGE_CONTRAST) ok++;
  }
  return ok / edge.length;
}

export type Box = { x0: number; y0: number; x1: number; y1: number };
/** Where the probe (a magenta frame drawn in the logo's place) landed on the poster. */
export function findProbe(px: Pixels): Box | null {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -1,
    y1 = -1;
  const d = px.data;
  for (let y = 0; y < px.height; y++)
    for (let x = 0; x < px.width; x++) {
      const o = (y * px.width + x) * 4;
      if (d[o] > 225 && d[o + 1] < 40 && d[o + 2] > 225) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  return x1 > x0 + 8 && y1 > y0 + 8 ? { x0, y0, x1, y1 } : null;
}

/** The poster's luminance under each pixel of a logo of size w × h drawn in the probe's place (the frame itself is skipped). */
export function lumUnder(px: Pixels, box: Box, w: number, h: number, inset = 6) {
  const bw = box.x1 - box.x0 + 1,
    bh = box.y1 - box.y0 + 1;
  const cache = new Float32Array(w * h).fill(-1);
  return (x: number, y: number) => {
    const k = y * w + x;
    if (cache[k] >= 0) return cache[k];
    const sx = Math.max(box.x0 + inset, Math.min(box.x1 - inset, box.x0 + Math.round((x / Math.max(1, w - 1)) * (bw - 1))));
    const sy = Math.max(box.y0 + inset, Math.min(box.y1 - inset, box.y0 + Math.round((y / Math.max(1, h - 1)) * (bh - 1))));
    const o = (sy * px.width + sx) * 4;
    return (cache[k] = relLum(px.data[o], px.data[o + 1], px.data[o + 2]));
  };
}

export const PLATE = { light: "rgba(255,255,255,.96)", dark: "rgba(18,19,24,.94)" } as const;
const PLATE_LUM = { light: relLum(250, 250, 250), dark: relLum(22, 23, 28) };
/** The plate the logo reads best on: white, or near black for a logo drawn in white. */
export function plateFor(logo: Pixels, edge = outline(logo)): { tone: "light" | "dark"; reads: number } {
  const light = outlineReads(logo, edge, () => PLATE_LUM.light);
  const dark = outlineReads(logo, edge, () => PLATE_LUM.dark);
  return dark > light + 0.08 ? { tone: "dark", reads: dark } : { tone: "light", reads: light };
}
