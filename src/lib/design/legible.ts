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

// ------------------------------------------------------------------ adapting a logo
// A logo never gets a box behind it: it takes the poster's background, and where it would melt
// in, its own colours adapt (the way brands keep a dark and a light version of their mark).

export type LogoMode = "original" | "inverted" | "white" | "black";

/**
 * The logo for a dark or a light background: "inverted" swaps its black and white (and greys)
 * and keeps its brand colours; "white" and "black" are the one-colour versions.
 */
export function recolour(logo: Pixels, mode: LogoMode): Pixels {
  if (mode === "original") return logo;
  const out = new Uint8Array(logo.data);
  for (let i = 0; i < out.length; i += 4) {
    if (!out[i + 3]) continue;
    if (mode === "white" || mode === "black") {
      const v = mode === "white" ? [255, 255, 255] : [18, 19, 24];
      out[i] = v[0];
      out[i + 1] = v[1];
      out[i + 2] = v[2];
      continue;
    }
    const r = out[i],
      g = out[i + 1],
      b = out[i + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    // Neutral pixels (black, white, grey) swap; coloured ones keep their colour, with a soft edge between.
    const keep = Math.max(0, Math.min(1, (chroma - 28) / 34));
    out[i] = Math.round((255 - r) * (1 - keep) + r * keep);
    out[i + 1] = Math.round((255 - g) * (1 - keep) + g * keep);
    out[i + 2] = Math.round((255 - b) * (1 - keep) + b * keep);
  }
  return { width: logo.width, height: logo.height, data: out };
}

/** Whether the logo is mostly light (its solid pixels' average luminance). */
export function logoIsLight(logo: Pixels) {
  let sum = 0,
    n = 0;
  for (let i = 0; i < logo.data.length; i += 4)
    if (logo.data[i + 3] > 128) {
      sum += relLum(logo.data[i], logo.data[i + 1], logo.data[i + 2]);
      n++;
    }
  return n ? sum / n > 0.4 : false;
}

/**
 * The version of the logo that reads on this background: as it is when it can, else its
 * inverted version (brand colours kept), else white or black. A one-colour logo goes straight
 * to white or black. reads is the share of its outline that stands out.
 */
/** How well the logo as it is reads: its outline, its ink, and the share of its outline that is light. */
export function readsAsIs(logo: Pixels, bgLum: (x: number, y: number) => number, edge = outline(logo)) {
  return { outline: outlineReads(logo, edge, bgLum), ink: inkReads(logo, bgLum) };
}

export function chooseLogo(logo: Pixels, bgLum: (x: number, y: number) => number, single: boolean, edge = outline(logo)): { mode: LogoMode; px: Pixels; reads: number } {
  const score = (mode: LogoMode) => {
    const px = recolour(logo, mode);
    const out = outlineReads(px, edge, bgLum);
    const ink = inkReads(px, bgLum);
    // It reads when its outline stands out, or when nearly all of it does (a thin light stroke
    // around dark letters may vanish on a light poster: the letters still read).
    return { mode, px, reads: Math.max(out, ink >= INK_READS ? Math.max(READS, ink) : (out + ink) / 2) };
  };
  const original = score("original");
  if (original.reads >= READS) return original;
  const mono = [score("white"), score("black")].sort((a, b) => b.reads - a.reads)[0];
  if (single) return mono.reads > original.reads ? mono : original;
  const inverted = score("inverted");
  if (inverted.reads >= READS || inverted.reads >= mono.reads - 0.05) return inverted.reads > original.reads ? inverted : original;
  return [original, inverted, mono].sort((a, b) => b.reads - a.reads)[0];
}

/** Nearly all of the logo stands out at this share. */
export const INK_READS = 0.78;
/** The share of all the logo's solid pixels that stand out from the background. */
export function inkReads(logo: Pixels, bgLum: (x: number, y: number) => number) {
  const w = logo.width;
  let ok = 0,
    n = 0;
  for (let i = 0, p = 0; i < logo.data.length; i += 4, p++) {
    if (logo.data[i + 3] < 128) continue;
    n++;
    if (ratio(relLum(logo.data[i], logo.data[i + 1], logo.data[i + 2]), bgLum(p % w, Math.floor(p / w))) >= EDGE_CONTRAST) ok++;
  }
  return n ? ok / n : 1;
}

/**
 * A soft shadow that hugs the logo's shape (no box), for a busy photo behind it: dark under a
 * light logo, light under a dark one. The canvas grows by pad on each side.
 */
export function withHalo(logo: Pixels, pad: number): Pixels {
  const { width: w, height: h } = logo;
  const W = w + pad * 2,
    H = h + pad * 2;
  const a = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[(y + pad) * W + x + pad] = logo.data[(y * w + x) * 4 + 3] / 255;
  // Two box blurs, across then down, make a soft spread of the shape.
  const blur = (src: Float32Array, r: number) => {
    const tmp = new Float32Array(W * H),
      out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      let s = 0;
      for (let x = -r; x <= r; x++) s += src[y * W + Math.max(0, Math.min(W - 1, x))];
      for (let x = 0; x < W; x++) {
        tmp[y * W + x] = s / (2 * r + 1);
        s += src[y * W + Math.min(W - 1, x + r + 1)] - src[y * W + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += tmp[Math.max(0, Math.min(H - 1, y)) * W + x];
      for (let y = 0; y < H; y++) {
        out[y * W + x] = s / (2 * r + 1);
        s += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
      }
    }
    return out;
  };
  const r = Math.max(2, Math.round(pad / 2));
  const soft = blur(blur(a, r), r);
  const shade = logoIsLight(logo) ? [0, 0, 0] : [255, 255, 255];
  const out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const ha = Math.min(1, soft[i] * 1.6) * 0.55;
    const x = (i % W) - pad,
      y = Math.floor(i / W) - pad;
    let lr = shade[0],
      lg = shade[1],
      lb = shade[2],
      la = 0;
    if (x >= 0 && y >= 0 && x < w && y < h) {
      const o = (y * w + x) * 4;
      lr = logo.data[o];
      lg = logo.data[o + 1];
      lb = logo.data[o + 2];
      la = logo.data[o + 3] / 255;
    }
    // The logo over its halo.
    const A = la + ha * (1 - la);
    const o = i * 4;
    if (A <= 0) continue;
    out[o] = Math.round((lr * la + shade[0] * ha * (1 - la)) / A);
    out[o + 1] = Math.round((lg * la + shade[1] * ha * (1 - la)) / A);
    out[o + 2] = Math.round((lb * la + shade[2] * ha * (1 - la)) / A);
    out[o + 3] = Math.round(A * 255);
  }
  return { width: W, height: H, data: out };
}

// ------------------------------------------------------------------ the logo as it is
// The brand's logo is never changed. Where it would melt in, the visual changes around it.

/** One score for how the logo, as it is, reads on a background (0..1; READS or more reads). */
export function logoReads(logo: Pixels, bgLum: (x: number, y: number) => number, edge = outline(logo)) {
  const out = outlineReads(logo, edge, bgLum);
  const ink = inkReads(logo, bgLum);
  return Math.max(out, ink >= INK_READS ? Math.max(READS, ink) : (out + ink) / 2);
}

/** Grounds a visual can give the logo, light and dark. */
export const GROUNDS = ["#FFFFFF", "#F3F2EE", "#101014", "#000000"] as const;

/** The ground the logo, as it is, reads best on, and how well. */
export function bestGround(logo: Pixels, edge = outline(logo)) {
  return GROUNDS.map((hex) => {
    const n = parseInt(hex.slice(1), 16);
    const l = relLum(n >> 16, (n >> 8) & 255, n & 255);
    return { hex, dark: l < 0.2, reads: logoReads(logo, () => l, edge) };
  }).sort((a, b) => b.reads - a.reads)[0];
}

/** Which background the logo, as it is, needs: light, dark, or either. */
export function logoNeed(logo: Pixels, edge = outline(logo)): "light" | "dark" | "any" {
  const light = logoReads(logo, () => relLum(243, 242, 238), edge);
  const dark = logoReads(logo, () => relLum(16, 16, 20), edge);
  if (light >= READS && dark >= READS) return "any";
  return light >= dark ? "light" : "dark";
}
