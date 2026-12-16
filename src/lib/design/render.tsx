import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { Poster } from "./poster";
import { POST_H, POST_W, type PosterSpec } from "./style";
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
function fonts() {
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

/** Draws the poster (PNG through Satori) and returns it as a JPEG for Facebook and Instagram. */
export async function renderPoster(spec: PosterSpec, hero: HeroImage | null, quality = 90): Promise<Buffer> {
  const mime = hero ? (isPng(hero.data) ? "image/png" : isJpeg(hero.data) ? "image/jpeg" : hero.mime) : "";
  const src = hero ? `data:${mime};base64,${hero.data.toString("base64")}` : "";
  const res = new ImageResponse(<Poster sp={spec} hero={src} heroAvg={heroSideColour(hero)} />, {
    width: POST_W,
    height: POST_H,
    fonts: await fonts(),
  });
  const png = Buffer.from(await res.arrayBuffer());
  if (!isPng(png)) throw new Error("Визията не се изрисува.");
  return encodeJpeg(decodePng(png), quality);
}
