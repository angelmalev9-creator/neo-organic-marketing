import "server-only";
import { decodePng, encodePng, isJpeg, isPng, type Pixels } from "./png";
import { isAvif, isJpegFile, isWebp, toPng } from "./webp";
import { contrast, lum, toHsl } from "./style";

// The brand's own logo on every poster, as NEO does it (neo-workflows engine.js logoCrop and
// placeLogo): taken from the brand's website, its plain background made transparent, its empty
// margins cut away, and placed top left straight on the poster's own background. Where it would
// melt into that background, the poster's tone changes; a one-colour logo may be shown in white
// or black instead, as brands do.

export type LogoInfo = {
  url: string;
  kind: "png" | "svg" | "jpeg";
  aspect: number;
  hist: number[]; // share of the logo's ink in 20 luminance bins
  single: boolean; // one colour (a word mark): may be shown in white or black
  hue: number | null; // its own colour, when a good part of the ink has one
  plate?: boolean; // could not be cleaned: shown on a small white plate
};
export type LogoAsset = { data: Buffer; mime: string; info: Omit<LogoInfo, "url"> };

const BINS = 20;
const histOf = (lums: number[]) => {
  const h = new Array<number>(BINS).fill(0);
  for (const l of lums) h[Math.min(BINS - 1, Math.floor(l * BINS))]++;
  const n = Math.max(1, lums.length);
  return h.map((x) => Math.round((x / n) * 1000) / 1000);
};
/** The share of the logo's ink that would hardly stand out against a background luminance. */
export function lowShare(hist: number[], against: number) {
  return hist.reduce((a, share, i) => a + (contrast((i + 0.5) / BINS, against) < 1.8 ? share : 0), 0);
}
const hexOf = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

function hueOf(colours: string[]) {
  const bins = new Array<number>(12).fill(0),
    sums = new Array<number>(12).fill(0);
  for (const c of colours) {
    const [h, s, l] = toHsl(c);
    if (s > 0.45 && l > 0.2 && l < 0.8) {
      const k = Math.floor(h / 30) % 12;
      bins[k]++;
      sums[k] += h;
    }
  }
  const top = bins.indexOf(Math.max(...bins));
  return colours.length && bins[top] / colours.length > 0.2 ? sums[top] / bins[top] : null;
}

function downscale(px: Pixels, max: number): Pixels {
  const k = Math.min(1, max / Math.max(px.width, px.height));
  if (k >= 1) return px;
  const w = Math.max(1, Math.round(px.width * k)),
    h = Math.max(1, Math.round(px.height * k));
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      // box average of the source pixels under this one (keeps edges smooth)
      const x0 = Math.floor(x / k),
        x1 = Math.min(px.width, Math.floor((x + 1) / k)),
        y0 = Math.floor(y / k),
        y1 = Math.min(px.height, Math.floor((y + 1) / k));
      let r = 0,
        g = 0,
        b = 0,
        a = 0,
        n = 0;
      for (let yy = y0; yy < Math.max(y0 + 1, y1); yy++)
        for (let xx = x0; xx < Math.max(x0 + 1, x1); xx++) {
          const i = (yy * px.width + xx) * 4;
          const al = px.data[i + 3];
          r += px.data[i] * al;
          g += px.data[i + 1] * al;
          b += px.data[i + 2] * al;
          a += al;
          n++;
        }
      const o = (y * w + x) * 4;
      out[o] = a ? r / a : 0;
      out[o + 1] = a ? g / a : 0;
      out[o + 2] = a ? b / a : 0;
      out[o + 3] = a / Math.max(1, n);
    }
  return { width: w, height: h, data: out };
}

/** A PNG logo cleaned the NEO way: plain background made transparent, margins cut away. */
export function cleanPngLogo(input: Pixels): { px: Pixels; info: Omit<LogoInfo, "url" | "kind"> } | null {
  const px = downscale(input, 900);
  const { width: w, height: h } = px;
  const d = new Uint8Array(px.data);
  const at = (X: number, Y: number) => (Y * w + X) * 4;
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  const ref = corners[0];
  const diff = (i: number) => Math.abs(d[i] - d[ref]) + Math.abs(d[i + 1] - d[ref + 1]) + Math.abs(d[i + 2] - d[ref + 2]);
  const plainBorder = corners.every((i) => d[i + 3] > 240 && diff(i) < 40);
  if (plainBorder) {
    // The plain background, reached from the edges (so white inside the logo stays), becomes transparent.
    const bg = new Uint8Array(w * h),
      queue = new Int32Array(w * h);
    let head = 0,
      tail = 0;
    const push = (p: number) => {
      if (!bg[p] && diff(p * 4) < 40) {
        bg[p] = 1;
        queue[tail++] = p;
      }
    };
    for (let X = 0; X < w; X++) {
      push(X);
      push((h - 1) * w + X);
    }
    for (let Y = 0; Y < h; Y++) {
      push(Y * w);
      push(Y * w + w - 1);
    }
    while (head < tail) {
      const p = queue[head++],
        X = p % w;
      if (X > 0) push(p - 1);
      if (X < w - 1) push(p + 1);
      if (p >= w) push(p - w);
      if (p < w * (h - 1)) push(p + w);
    }
    if (tail < w * h * 0.04) return null; // hardly any background came away: a photo, not a logo
    for (let p = 0; p < w * h; p++) {
      if (bg[p]) {
        d[p * 4 + 3] = 0;
        continue;
      }
      const X = p % w;
      const edge = (X > 0 && bg[p - 1]) || (X < w - 1 && bg[p + 1]) || (p >= w && bg[p - w]) || (p < w * (h - 1) && bg[p + w]);
      if (edge) d[p * 4 + 3] = Math.min(d[p * 4 + 3], Math.round(255 * Math.min(1, (diff(p * 4) - 40) / 90 + 0.15)));
    }
  } else if (corners.every((i) => d[i + 3] > 240)) {
    return null; // a picture with a busy background (a photo or a banner), not a clean logo
  }
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let Y = 0; Y < h; Y++)
    for (let X = 0; X < w; X++)
      if (d[at(X, Y) + 3] > 24) {
        if (X < x0) x0 = X;
        if (X > x1) x1 = X;
        if (Y < y0) y0 = Y;
        if (Y > y1) y1 = Y;
      }
  if (x1 < x0 || y1 < y0) return null;
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
  const cx0 = Math.max(0, x0 - pad),
    cy0 = Math.max(0, y0 - pad);
  const cw = Math.min(w, x1 + pad + 1) - cx0,
    ch = Math.min(h, y1 + pad + 1) - cy0;
  const out = new Uint8Array(cw * ch * 4);
  for (let Y = 0; Y < ch; Y++) out.set(d.subarray(at(cx0, cy0 + Y), at(cx0, cy0 + Y) + cw * 4), Y * cw * 4);
  // Its ink: luminance of every drawn pixel, whether it is one colour, and its own hue.
  const lums: number[] = [],
    cols: string[] = [];
  const ink: number[] = [];
  for (let i = 0; i < out.length; i += 8) if (out[i + 3] > 128) ink.push(i);
  const mid = [0, 1, 2].map((j) => {
    const a = ink.map((i) => out[i + j]).sort((p, q) => p - q);
    return a.length ? a[a.length >> 1] : 0;
  });
  for (const i of ink) {
    const hx = hexOf(out[i], out[i + 1], out[i + 2]);
    lums.push(lum(hx));
    cols.push(hx);
  }
  const single = ink.length > 0 && ink.filter((i) => Math.abs(out[i] - mid[0]) + Math.abs(out[i + 1] - mid[1]) + Math.abs(out[i + 2] - mid[2]) < 90).length / ink.length > 0.88;
  return { px: { width: cw, height: ch, data: out }, info: { aspect: cw / ch, hist: histOf(lums), single, hue: hueOf(cols) } };
}

// ------------------------------------------------------------------ SVG logos
const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#ff0000", blue: "#0000ff", green: "#008000", currentcolor: "#000000" };
function colourOf(v: string) {
  const s = v.trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  let m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return "#" + [...m[1]].map((c) => c + c).join("");
  m = s.match(/^#([0-9a-f]{6})/);
  if (m) return "#" + m[1];
  m = s.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
  if (m) return hexOf(Number(m[1]), Number(m[2]), Number(m[3]));
  return "";
}
const PAINT = /(fill|stroke|stop-color)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|[a-zA-Z]+)/g;

/** A safe, self-contained SVG logo with an explicit size, and what its ink looks like. */
export function cleanSvgLogo(text: string): { svg: string; info: Omit<LogoInfo, "url" | "kind"> } | null {
  let svg = text.slice(text.search(/<svg[\s>]/i));
  const end = svg.toLowerCase().lastIndexOf("</svg>");
  if (end < 0 || svg.length > 400_000) return null;
  svg = svg
    .slice(0, end + 6)
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/(xlink:)?href\s*=\s*("(?!#|data:)[^"]*"|'(?!#|data:)[^']*')/gi, "");
  const open = svg.match(/<svg\b[^>]*>/i)?.[0] ?? "";
  const vb = open.match(/viewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  const wAttr = Number((open.match(/\swidth\s*=\s*["']?([\d.]+)/i) ?? [])[1]);
  const hAttr = Number((open.match(/\sheight\s*=\s*["']?([\d.]+)/i) ?? [])[1]);
  const vw = vb ? Number(vb[3]) : wAttr,
    vh = vb ? Number(vb[4]) : hAttr;
  if (!vw || !vh) return null;
  // An explicit size, so the picture has an intrinsic shape wherever it is drawn.
  let head = open.replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  if (!vb) head = head.replace(/<svg\b/i, `<svg viewBox="0 0 ${vw} ${vh}"`);
  if (!/xmlns=/.test(head)) head = head.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  head = head.replace(/<svg\b/i, `<svg width="${vw}" height="${vh}"`);
  svg = head + svg.slice(open.length);
  const cols = [...svg.matchAll(PAINT)].map((m) => colourOf(m[2])).filter(Boolean);
  if (!cols.length || /<(path|rect|circle|polygon|text|g)\b(?![^>]*fill)/i.test(svg)) cols.push("#000000"); // unpainted shapes are black
  const uniq = [...new Set(cols)];
  return { svg, info: { aspect: vw / vh, hist: histOf(cols.map(lum)), single: uniq.length === 1, hue: hueOf(cols) } };
}

/** The same SVG logo in one colour (white or black), as brands show a word mark on a photo. */
export function recolourSvg(svg: string, colour: string) {
  return svg
    .replace(PAINT, (all, prop: string, value: string) => (/^none$|^transparent$/i.test(value) ? all : all.replace(value, colour)))
    .replace(/<svg\b/i, `<svg fill="${colour}"`);
}

/** The same PNG logo in one colour: its own shape, filled with that colour. */
export function recolourPng(png: Buffer, colour: string) {
  const px = decodePng(png);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  const d = new Uint8Array(px.data);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
  return encodePng({ ...px, data: d });
}

// ------------------------------------------------------------------ finding the logo
async function download(url: string, max = 3_000_000) {
  // PNG or SVG when the server can choose (many send WebP to browsers that accept it).
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; NeoOrganicMarketing/1.0)", Accept: "image/svg+xml,image/png,image/jpeg;q=0.9,image/*;q=0.5" }, redirect: "follow", signal: AbortSignal.timeout(12_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > max) throw new Error("too big");
  return { buf, type: r.headers.get("content-type") ?? "" };
}

/** Turns a logo file (PNG, SVG or JPEG) into a clean logo asset, or null when it is not usable. */
export function logoFromBytes(buf: Buffer, type = ""): LogoAsset | null {
  if (isPng(buf)) {
    const c = cleanPngLogo(decodePng(buf));
    return c ? { data: encodePng(c.px), mime: "image/png", info: { kind: "png", ...c.info } } : null;
  }
  const head = buf.subarray(0, 600).toString("utf8");
  if (/svg/i.test(type) || /<svg[\s>]/i.test(head) || /<\?xml/i.test(head)) {
    const c = cleanSvgLogo(buf.toString("utf8"));
    return c ? { data: Buffer.from(c.svg, "utf8"), mime: "image/svg+xml", info: { kind: "svg", ...c.info } } : null;
  }
  if (isJpeg(buf)) {
    // A JPEG cannot be cleaned here: it is shown on a small white plate. Its size is read from the file.
    const size = jpegSize(buf);
    if (!size) return null;
    return { data: buf, mime: "image/jpeg", info: { kind: "jpeg", aspect: size.w / size.h, hist: histOf([0.1]), single: false, hue: null } };
  }
  return null;
}

function jpegSize(buf: Buffer) {
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return null;
}

/** A logo the owner uploads: cleaned when possible, otherwise shown as it is on a white plate. */
export function logoFromUpload(buf: Buffer, type = ""): LogoAsset | null {
  const clean = logoFromBytes(buf, type);
  if (clean) return clean;
  if (isPng(buf)) {
    const px = decodePng(buf);
    return { data: buf, mime: "image/png", info: { kind: "png", aspect: px.width / px.height, hist: histOf([0.1]), single: false, hue: null, plate: true } };
  }
  return null;
}

/** Any logo file, WebP and AVIF included (turned into PNG first). */
export async function logoFromFile(buf: Buffer, type = ""): Promise<LogoAsset | null> {
  if (isWebp(buf) || isAvif(buf)) {
    const png = await toPng(buf);
    return png ? logoFromBytes(png, "image/png") : null;
  }
  // A JPEG logo usually sits on a plain colour: as a PNG its background can be taken away.
  if (isJpegFile(buf)) {
    const png = await toPng(buf);
    const clean = png ? logoFromBytes(png, "image/png") : null;
    if (clean) return clean;
  }
  return logoFromBytes(buf, type);
}

/** A raster logo this small is an icon, not the logo people see on the site. */
function tooSmall(buf: Buffer) {
  if (isPng(buf) && buf.length > 24) return Math.max(buf.readUInt32BE(16), buf.readUInt32BE(20)) < 64;
  return false;
}

/** The best candidate (they come ranked: inline SVG or URL) that gives a clean logo. */
export async function findLogo(candidates: { url?: string; svg?: string }[]): Promise<LogoAsset | null> {
  let small: LogoAsset | null = null;
  for (const c of candidates.slice(0, 8)) {
    try {
      if (c.svg) {
        const a = logoFromBytes(Buffer.from(c.svg, "utf8"), "image/svg+xml");
        if (a) return a;
        continue;
      }
      if (!c.url) continue;
      const { buf, type } = await download(c.url);
      const a = await logoFromFile(buf, type);
      if (a && tooSmall(a.data)) small ??= a;
      else if (a) return a;
    } catch {}
  }
  return small;
}
