import "server-only";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { geminiImage, geminiSpeech } from "../gemini";
import { HERO_LOGIC_OK, reviewHero, writeReelScript, type ReelScript } from "../plan-ai";
import { HERO_RULES, PREMIUM, lum } from "../design/style";
import { decodePng, isPng } from "../design/png";
import { encodeJpeg } from "../design/jpeg";
import { captionsAss, composeReel, T, timeline, voiceTrack } from "./compose";
import { endCardPng } from "./end-card";
import { reelCoverJpeg } from "./cover";

// A Reel for a post, the NEO way: the director writes 4-5 scenes (a spoken line and a picture
// brief each), Gemini paints every scene in the brand's look and reads the lines, and ffmpeg puts
// it together with camera motion, transitions, word-by-word captions and the brand's end card.

export type ReelAssets = {
  script: ReelScript;
  voice: string;
  scenes: { voice: string; visual: string; imageUrl: string; audioUrl: string; seconds: number; rate: number }[];
};

export type Uploader = (pathname: string, data: Buffer, contentType: string) => Promise<string>;

/** The picture brief for one scene, with NEO's composition and quality rules. */
export function reelScenePrompt(visual: string, business: string, style: string) {
  return [
    `Vertical 9:16 frame for a premium social media Reel${business ? " of a " + business : ""}: ${visual.slice(0, 500)}.`,
    "Composition: one continuous photograph that fills the whole vertical frame edge to edge — no borders, no blurred or empty bands at the top or bottom, no frames, no split screen, no collage. One clear subject in the middle, big and clearly lit, with a little calm space below it.",
    "Editorial look like a premium campaign: a real, beautiful, art-directed place that suits the business, motivated natural light, rich but true colours, shallow depth of field.",
    style ? `Brand look (from the brand's own website): ${style.slice(0, 600)}` : "",
    HERO_RULES,
    PREMIUM,
  ]
    .filter(Boolean)
    .join("\n");
}

const ext = (mime: string) => (/png/.test(mime) ? "png" : /webp/.test(mime) ? "webp" : "jpg");

async function pool<T, R>(items: T[], size: number, fn: (x: T, i: number) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < items.length; i = next++) out[i] = await fn(items[i], i);
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return out;
}

/** Stage 1: the script, the scene pictures and the voice-over, stored as files. */
export async function buildReelAssets(opts: { postId: string; bizId: string; brandName: string; industry: string; style: string; caption: string; language: string; upload: Uploader }): Promise<ReelAssets> {
  const script = await writeReelScript({ brandName: opts.brandName, industry: opts.industry, caption: opts.caption, language: opts.language });
  if (script.scenes.length < 3) throw new Error("Сценарият за видеото е твърде кратък.");
  const voice = "Kore";
  const style = "Read this as a warm, confident and natural voice-over for a short social media ad, at a lively but clear pace";
  const [images, audio] = await Promise.all([
    pool(script.scenes, 3, async (s) => {
      const prompt = reelScenePrompt(s.visual, opts.industry, opts.style);
      const paint = async (extra = "") => {
        let last: unknown;
        for (let a = 0; a < 2; a++) {
          try {
            return await geminiImage({ prompt: prompt + extra, aspectRatio: "9:16" });
          } catch (e) {
            last = e;
          }
        }
        throw last;
      };
      // NEO's quality editor checks every scene; one that makes no sense is painted once more.
      let img = await paint();
      const review = await reviewHero({ caption: s.voice }, s.visual, img);
      if (review && review.logic < HERO_LOGIC_OK) {
        const again = await paint(`\nAn earlier attempt had these mistakes; avoid them: ${review.problems.join("; ")}`).catch(() => null);
        const second = again ? await reviewHero({ caption: s.voice }, s.visual, again) : null;
        if (again && (!second || second.logic >= review.logic)) img = again;
      }
      return img;
    }),
    pool(script.scenes, 3, (s) => geminiSpeech(s.voice, { voice, style })),
  ]);
  const scenes = await Promise.all(
    script.scenes.map(async (s, i) => ({
      voice: s.voice,
      visual: s.visual,
      imageUrl: await opts.upload(`reel/${opts.bizId}/${opts.postId}/scene-${i}.${ext(images[i].mime)}`, images[i].data, images[i].mime),
      audioUrl: await opts.upload(`reel/${opts.bizId}/${opts.postId}/voice-${i}.pcm`, audio[i].pcm, "application/octet-stream"),
      seconds: audio[i].seconds,
      rate: audio[i].rate,
    })),
  );
  return { script, voice, scenes };
}

async function fetchBuffer(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`Файлът не може да се изтегли (${r.status}).`);
  return Buffer.from(await r.arrayBuffer());
}

async function ffmpegPath() {
  const mod = (await import("ffmpeg-static")) as unknown as { default?: string | null } | string;
  const p = typeof mod === "string" ? mod : mod.default;
  if (!p) throw new Error("ffmpeg не е наличен на сървъра.");
  return p;
}

/** Stage 2: the finished Reel (MP4) and its cover (JPEG). */
export async function renderReel(opts: {
  postId: string;
  bizId: string;
  assets: ReelAssets;
  brand: { name: string; accent: string; website: string; phone: string; logo?: { src: string; w: number; h: number } | null };
  upload: Uploader;
}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reel-"));
  try {
    const sc = opts.assets.scenes;
    const files = await Promise.all(
      sc.map(async (s, i) => {
        const data = await fetchBuffer(s.imageUrl);
        const name = `s${i}.${isPng(data) ? "png" : "jpg"}`;
        await writeFile(path.join(dir, name), data);
        return { name, data };
      }),
    );
    const pcms = await Promise.all(sc.map((s) => fetchBuffer(s.audioUrl)));
    const rate = sc[0].rate || 24000;
    // Each scene lasts as long as its line, plus a breath; transitions overlap the scenes.
    const durations = sc.map((s, i) => s.seconds + 0.75 + (i ? T : 0));
    const endSeconds = 2.6;
    const { starts, total } = timeline([...durations, endSeconds]);
    const at = sc.map((_, i) => starts[i] + (i ? T * 0.6 : 0.2));
    const wav = voiceTrack(pcms.map((pcm, i) => ({ pcm, at: at[i] })), total, rate);
    const accent = opts.brand.accent;
    const highlight = /^#[0-9a-f]{6}$/i.test(accent) && lum(accent) > 0.25 ? accent : "#FFD84D";
    const ass = captionsAss(
      sc.map((s, i) => ({ text: s.voice, at: at[i], seconds: s.seconds })),
      highlight,
    );
    const end = await endCardPng({
      name: opts.brand.name,
      headline: opts.assets.script.headline,
      cta: opts.assets.script.cta,
      accent,
      website: opts.brand.website,
      phone: opts.brand.phone,
      logo: opts.brand.logo ?? null,
    });
    await writeFile(path.join(dir, "end.png"), end);
    const r = await composeReel({
      ffmpeg: await ffmpegPath(),
      dir,
      scenes: files.map((f, i) => ({ image: f.name, seconds: durations[i] })),
      endCard: "end.png",
      endSeconds,
      voiceWav: wav,
      captions: ass,
      fontsDir: path.join(process.cwd(), "src", "assets", "fonts"),
    });
    const mp4 = await readFile(r.file);
    const videoUrl = await opts.upload(`reel/${opts.bizId}/${opts.postId}.mp4`, mp4, "video/mp4");
    // The cover (the calendar's and the networks' thumbnail): the first scene with the Reel's
    // headline on it; the bare scene if that cannot be drawn.
    const first = files[0].data;
    const cover = await reelCoverJpeg({ scene: first, headline: opts.assets.script.headline, brand: opts.brand.name, accent }).catch(() =>
      isPng(first) ? encodeJpeg(decodePng(first), 88) : first,
    );
    const coverUrl = await opts.upload(`reel/${opts.bizId}/${opts.postId}-cover.jpg`, cover, "image/jpeg");
    return { videoUrl, coverUrl, seconds: r.seconds, bytes: mp4.length };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
