import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { Poster, type LogoDraw } from "./poster";
import { POST_H, POST_LOOKS, POST_W, colours, contrast, lum, sceneColours, toHsl, type PosterSpec } from "./style";
import { lowShare, recolourPng, recolourSvg, type LogoInfo } from "./logo";
import { averageColour, decodePng, isJpeg, isPng } from "./png";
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
  if (sp.layout === "promo") return sceneColours(heroAvg || "#101014", sp.accent).behind;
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
  const aspect = Math.max(0.2, Math.min(8, info.aspect || 1));
  let h = Math.sqrt(LOGO_AREA / aspect),
    w = h * aspect;
  const maxW = POST_W * (sp.layout === "panel" ? 0.46 : 0.42) - (plate ? 28 : 0);
  if (w > maxW) {
    w = maxW;
    h = w / aspect;
  }
  const maxH = LOGO_MAX_H - (plate ? 20 : 0);
  if (h > maxH) {
    h = maxH;
    w = h * aspect;
  }
  return { spec: sp, draw: { src: `data:${mime};base64,${data.toString("base64")}`, w: Math.round(w), h: Math.round(h), plate } };
}

/** Draws the poster (PNG through Satori) and returns it as a JPEG for Facebook and Instagram, with the spec as drawn. */
export async function renderPoster(spec: PosterSpec, hero: HeroImage | null, logo: LogoImage | null = null, quality = 90): Promise<{ jpeg: Buffer; spec: PosterSpec }> {
  const mime = hero ? (isPng(hero.data) ? "image/png" : isJpeg(hero.data) ? "image/jpeg" : hero.mime) : "";
  const src = hero ? `data:${mime};base64,${hero.data.toString("base64")}` : "";
  const heroAvg = heroSideColour(hero);
  let sp = spec;
  let draw: LogoDraw | null = null;
  if (logo) {
    const placed = placeLogo(spec, logo, heroAvg);
    sp = placed.spec;
    draw = placed.draw;
  }
  const res = new ImageResponse(<Poster sp={sp} hero={src} heroAvg={heroAvg} logo={draw} />, {
    width: POST_W,
    height: POST_H,
    fonts: await fonts(),
  });
  const png = Buffer.from(await res.arrayBuffer());
  if (!isPng(png)) throw new Error("Визията не се изрисува.");
  return { jpeg: encodeJpeg(decodePng(png), quality), spec: sp };
}
