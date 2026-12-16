import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactElement } from "react";
import { ImageResponse } from "next/og";
import { Poster, type LogoDraw } from "./poster";
import { POST_H, POST_LOOKS, POST_W, colours, contrast, fitLayout, lum, normalizePost, promoForce, sceneColours, tonesFor, toHsl, type LogoGround, type PosterBrief, type PosterSpec } from "./style";
import { lowShare, recolourPng, recolourSvg, type LogoInfo } from "./logo";
import { averageColour, decodePng, isJpeg, isPng, type Pixels } from "./png";
import { findProbe, logoNeed, logoReads, lumUnder, matte, outline, plateFor, READS } from "./legible";
import { encodeJpeg } from "./jpeg";

const FONT_FILES: { file: string; name: string; weight: 500 | 600 | 700 | 800 | 900 }[] = [
  { file: "InterDisplay-Black.otf", name: "Display", weight: 900 },
  { file: "InterDisplay-ExtraBold.otf", name: "Display", weight: 800 },
  { file: "InterDisplay-Bold.otf", name: "Display", weight: 700 },
  { file: "Inter-SemiBold.otf", name: "Text", weight: 600 },
  { file: "Inter-Medium.otf", name: "Text", weight: 500 },
];

let fontsCache: Promise<{ name: string; data: ArrayBuffer; weight: 500 | 600 | 700 | 800 | 900; style: "normal" }[]> | null = null;
export function fonts() {
  fontsCache ??= Promise.all(
    FONT_FILES.map(async (f) => {
      const buf = await readFile(path.join(process.cwd(), "src", "assets", "fonts", f.file));
      const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
      return { name: f.name, data, weight: f.weight, style: "normal" as const };
    }),
  ).catch((e) => {
    fontsCache = null;
    throw e;
  });
  return fontsCache;
}

export type HeroImage = { data: Buffer; mime: string };

/** The colour of the words' side of a picture (left 46%), when it can be read; else empty. */
export function heroSideColour(hero: HeroImage | null) {
  if (!hero || !isPng(hero.data)) return "";
  try {
    return averageColour(decodePng(hero.data), { x: 0, y: 0, w: 0.46, h: 1 });
  } catch {
    return "";
  }
}

export type LogoImage = { data: Buffer; info: Omit<LogoInfo, "url"> };

// The logo stands as big as the poster allows (about the same area whatever its shape) but
// never crowds the words.
const LOGO_AREA = 40_000;
const LOGO_MAX_H = 130;

/** The colour right behind the logo (top left) for a spec. */
function behindOf(sp: PosterSpec, tone: string, heroAvg: string) {
  if (sp.layout === "promo") return sceneColours(heroAvg || "#101014", sp.accent, promoForce(sp.look.tone)).behind;
  if (sp.layout === "editorial") return "#1c1c1e";
  return colours(sp.layout, sp.accent, tone).bg;
}
const MELTS = 0.3,
  MOSTLY = 0.6;
/** A background is wrong for the logo: a saturated stage in its own colour, or one most of it melts into. */
function clashes(info: LogoImage["info"], bg: string) {
  const [h, s, l] = toHsl(bg);
  if (info.hue != null && s >= 0.35 && l >= 0.2 && l <= 0.85 && Math.abs(((h - info.hue + 540) % 360) - 180) < 35) return true;
  return lowShare(info.hist, lum(bg)) > MOSTLY;
}

/**
 * Places the brand's logo the NEO way: the poster's tone changes where the logo would melt into
 * it; a one-colour logo is shown in white or black instead; a logo that cannot be cleaned (or
 * still melts) stands on a small white plate.
 */
export function placeLogo(spec: PosterSpec, logo: LogoImage, heroAvg: string): { spec: PosterSpec; draw: LogoDraw } {
  const info = logo.info;
  let sp = spec;
  let plate = info.kind === "jpeg" || !!info.plate;
  const tones = POST_LOOKS[sp.layout]?.tone ?? [];
  if (!plate && !info.single && tones.length > 1 && sp.layout !== "editorial" && sp.layout !== "promo") {
    for (const t of [sp.look.tone, ...tones.filter((x) => x !== sp.look.tone)])
      if (!clashes(info, behindOf(sp, t, heroAvg))) {
        sp = { ...sp, look: { ...sp.look, tone: t } };
        break;
      }
  }
  const behind = behindOf(sp, sp.look.tone, heroAvg);
  const bl = lum(behind);
  let data = logo.data;
  let mime = info.kind === "svg" ? "image/svg+xml" : info.kind === "png" ? "image/png" : "image/jpeg";
  if (!plate) {
    const melts = lowShare(info.hist, bl);
    if (info.single && melts > MELTS) {
      const knock = contrast(1, bl) >= contrast(lum("#121318"), bl) ? "#FFFFFF" : "#121318";
      if (info.kind === "svg") data = Buffer.from(recolourSvg(logo.data.toString("utf8"), knock), "utf8");
      else if (info.kind === "png") {
        data = recolourPng(logo.data, knock);
        mime = "image/png";
      }
    } else if (!info.single && melts > MOSTLY) plate = true;
  }
  return { spec: sp, draw: { src: dataUri(data, mime), ...logoSize(info.aspect, sp.layout, plate), plate } };
}

const dataUri = (data: Buffer, mime: string) => `data:${mime};base64,${data.toString("base64")}`;
const mimeOf = (info: LogoImage["info"]) => (info.kind === "svg" ? "image/svg+xml" : info.kind === "png" ? "image/png" : "image/jpeg");

function logoSize(aspectIn: number, layout: string, plate: boolean) {
  const aspect = Math.max(0.2, Math.min(8, aspectIn || 1));
  let h = Math.sqrt(LOGO_AREA / aspect),
    w = h * aspect;
  const maxW = POST_W * (layout === "panel" ? 0.46 : 0.42) - (plate ? 28 : 0);
  if (w > maxW) {
    w = maxW;
    h = w / aspect;
  }
  const maxH = LOGO_MAX_H - (plate ? 20 : 0);
  if (h > maxH) {
    h = maxH;
    w = h * aspect;
  }
  return { w: Math.round(w), h: Math.round(h) };
}

async function drawPx(node: ReactElement, width: number, height: number): Promise<Pixels> {
  const res = new ImageResponse(node, { width, height, fonts: await fonts() });
  return decodePng(Buffer.from(await res.arrayBuffer()));
}

/** A logo's true pixels at a size, transparency included. */
export async function logoPixels(src: string, w: number, h: number): Promise<Pixels> {
  const on = (bg: string) =>
    drawPx(
      <div style={{ display: "flex", width: w, height: h, backgroundColor: bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={w} height={h} alt="" style={{ width: w, height: h }} />
      </div>,
      w,
      h,
    );
  const [black, white] = await Promise.all([on("#000000"), on("#FFFFFF")]);
  return matte(black, white);
}

/** The plate tone a logo reads best on. */
export async function plateToneFor(src: string, w: number, h: number) {
  return plateFor(await logoPixels(src, w, h)).tone;
}

/**
 * Makes sure the logo can be read where it stands, on the real poster: its outline is checked
 * against the pixels under it. When it melts in, the poster's tone changes (where the layout
 * allows), a one-colour logo turns white or black, and as a last resort the logo stands on a
 * plate, white or dark, whichever it reads on.
 */
// The logo is checked from its pixels at twice its drawn size.
const SCALE = 2;

/** Which background the brand's logo, as it is, needs: light, dark, or either. */
export async function logoGround(logo: LogoImage | null): Promise<LogoGround> {
  if (!logo || logo.info.kind === "jpeg" || logo.info.plate) return "any";
  const a = Math.max(0.2, Math.min(8, logo.info.aspect || 1));
  const w = Math.round(a >= 1 ? 360 : 360 * a),
    h = Math.round(a >= 1 ? 360 / a : 360);
  const px = await logoPixels(dataUri(logo.data, mimeOf(logo.info)), Math.max(16, w), Math.max(16, h)).catch(() => null);
  return px ? logoNeed(px) : "any";
}

/**
 * Makes sure the brand's logo reads where it stands, and never changes it: the logo is as on the
 * site, with no box and no other colours, and the whole visual's background suits it. It is
 * checked against the real pixels under it; where it would melt in, another tone of the layout
 * whose background suits the logo is used, else the layout's counterpart (a light panel for a
 * dark stage, a light promo for a dark photo), with the same picture and words.
 */
async function legibleLogo(hero: string, heroAvg: string, logo: LogoImage, first: { spec: PosterSpec; draw: LogoDraw }): Promise<{ spec: PosterSpec; draw: LogoDraw; reads?: number }> {
  const info = logo.info;
  const original = dataUri(logo.data, mimeOf(info));
  // A logo that could not be separated from its own background (a photo-like file) keeps it.
  if (info.kind === "jpeg" || info.plate) {
    const size = logoSize(info.aspect, first.spec.layout, true);
    return { spec: first.spec, draw: { src: original, ...size, plate: true, plateTone: await plateToneFor(original, size.w, size.h) } };
  }
  const drawFor = (sp: PosterSpec): LogoDraw => ({ src: original, ...logoSize(info.aspect, sp.layout, false), plate: false });
  const d0 = drawFor(first.spec);
  const px = await logoPixels(original, d0.w * SCALE, d0.h * SCALE);
  const edge = outline(px);
  const need = logoNeed(px, edge);
  const score = async (sp: PosterSpec) => {
    const d = drawFor(sp);
    const probe = await drawPx(<Poster sp={sp} hero={hero} heroAvg={heroAvg} logo={{ ...d, probe: true }} />, POST_W, POST_H);
    const box = findProbe(probe);
    return box ? logoReads(px, lumUnder(probe, box, px.width, px.height, 6), edge) : 1;
  };

  const tried: { sp: PosterSpec; reads: number }[] = [];
  const attempt = async (sp: PosterSpec) => {
    const reads = await score(sp);
    tried.push({ sp, reads });
    return reads >= READS;
  };
  if (await attempt(first.spec)) return { spec: first.spec, draw: drawFor(first.spec), reads: tried[0].reads };

  // Another tone of the same layout, the ones whose background suits the logo first.
  const layout = first.spec.layout;
  const fitting = tonesFor(layout, need);
  const order = [...fitting, ...(POST_LOOKS[layout]?.tone ?? []).filter((t) => !fitting.includes(t))].filter((t) => t !== first.spec.look.tone);
  for (const t of order) {
    const sp = { ...first.spec, look: { ...first.spec.look, tone: t } };
    if (await attempt(sp)) return { spec: sp, draw: drawFor(sp), reads: tried[tried.length - 1].reads };
  }

  // The layout's counterpart whose whole background suits the logo, same picture and words.
  const other = fitLayout(layout, need);
  if (other !== layout && hero) {
    for (const t of tonesFor(other, need)) {
      const sp = normalizePost({ ...(first.spec as unknown as PosterBrief), layout: other }, { hasHero: true, brand: first.spec.brand, look: { scene: POST_LOOKS[other].scene[0], tone: t, flip: false } });
      if (await attempt(sp)) return { spec: sp, draw: drawFor(sp), reads: tried[tried.length - 1].reads };
    }
  }

  // Nothing reads fully: the best of what was tried.
  const best = tried.sort((a, b) => b.reads - a.reads)[0];
  return { spec: best.sp, draw: drawFor(best.sp), reads: best.reads };
}

/** Draws the poster (PNG through Satori) and returns it as a JPEG for Facebook and Instagram, with the spec as drawn. */
export type LogoPlaced = { plate: boolean; plateTone?: "light" | "dark"; reads?: number; layout?: string; tone?: string };
export async function renderPoster(spec: PosterSpec, hero: HeroImage | null, logo: LogoImage | null = null, quality = 90): Promise<{ jpeg: Buffer; spec: PosterSpec; logo: LogoPlaced | null }> {
  const mime = hero ? (isPng(hero.data) ? "image/png" : isJpeg(hero.data) ? "image/jpeg" : hero.mime) : "";
  const src = hero ? `data:${mime};base64,${hero.data.toString("base64")}` : "";
  const heroAvg = heroSideColour(hero);
  let sp = spec;
  let draw: LogoDraw | null = null;
  let placedInfo: LogoPlaced | null = null;
  if (logo) {
    const first = placeLogo(spec, logo, heroAvg);
    const placed = await legibleLogo(src, heroAvg, logo, first).catch((e) => {
      console.error("[logo] readability check failed", e);
      return first;
    });
    sp = placed.spec;
    draw = placed.draw;
    placedInfo = { plate: draw.plate, plateTone: draw.plateTone, reads: "reads" in placed ? placed.reads : undefined, layout: placed.spec.layout, tone: placed.spec.look.tone };
  }
  const res = new ImageResponse(<Poster sp={sp} hero={src} heroAvg={heroAvg} logo={draw} />, {
    width: POST_W,
    height: POST_H,
    fonts: await fonts(),
  });
  const png = Buffer.from(await res.arrayBuffer());
  if (!isPng(png)) throw new Error("Визията не се изрисува.");
  return { jpeg: encodeJpeg(decodePng(png), quality), spec: sp, logo: placedInfo };
}
