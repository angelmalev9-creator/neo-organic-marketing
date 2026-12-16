// Puts a Reel together with ffmpeg: every scene a still picture with slow camera motion (Ken
// Burns), transitions between the scenes, the voice-over, burned-in captions that light up word
// by word as they are spoken, and the brand's end card. 1080×1920, 30 fps, H.264 + AAC.
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";

export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const T = 0.45; // transition length (s)
const TRANSITIONS = ["smoothleft", "fadeblack", "circleopen", "smoothup", "slideleft", "fade"];
const MOTIONS = ["in", "left", "out", "right"] as const;

export type ReelScene = { image: string; seconds: number; voice: string; caption: string; voiceSeconds: number; voiceAt: number };

/** Where each scene starts on the timeline (transitions overlap the scenes by T). */
export function timeline(durations: number[]) {
  const starts: number[] = [];
  let t = 0;
  durations.forEach((d, i) => {
    starts.push(t);
    t += d - (i < durations.length - 1 ? T : 0);
  });
  return { starts, total: t };
}

// ------------------------------------------------------------------ audio
/** Mixes the scenes' voice (PCM 16-bit mono) onto one track at their times, as a WAV file. */
export function voiceTrack(parts: { pcm: Buffer; at: number }[], total: number, rate = 24000) {
  const samples = Math.ceil(total * rate);
  const out = new Int16Array(samples);
  for (const p of parts) {
    const src = new Int16Array(p.pcm.buffer, p.pcm.byteOffset, Math.floor(p.pcm.byteLength / 2));
    const off = Math.round(p.at * rate);
    for (let i = 0; i < src.length && off + i < samples; i++) out[off + i] = src[i];
  }
  const data = Buffer.from(out.buffer);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

// ------------------------------------------------------------------ captions
const assTime = (s: number) => {
  const cs = Math.max(0, Math.round(s * 100));
  const h = Math.floor(cs / 360000),
    m = Math.floor((cs % 360000) / 6000),
    sec = Math.floor((cs % 6000) / 100),
    c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
};
// ASS colours are &HAABBGGRR.
const assColour = (hex: string, alpha = 0) => {
  const h = /^#?[0-9a-f]{6}$/i.test(hex) ? hex.replace("#", "") : "FFD84D";
  return `&H${alpha.toString(16).padStart(2, "0")}${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`.toUpperCase();
};
const escAss = (s: string) => s.replace(/[{}\\]/g, "").replace(/\n/g, " ");

/**
 * Captions the way Reels show them: a few big words at a time in the lower middle, each word
 * lighting up in the highlight colour as it is spoken (timed by its length within the line).
 */
export function captionsAss(lines: { text: string; at: number; seconds: number }[], highlight = "#FFD84D", font = "Inter Display Black") {
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,${font},92,${assColour(highlight)},&H00FFFFFF,&H00000000,&H78000000,0,0,0,0,100,100,0,0,1,8,4,2,80,80,600,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const events: string[] = [];
  for (const line of lines) {
    const words = line.text.toLocaleUpperCase("bg").split(/\s+/).filter(Boolean);
    if (!words.length || line.seconds <= 0) continue;
    // Chunks of up to 3 words (or ~18 letters), so a line never covers the picture.
    const chunks: string[][] = [];
    let cur: string[] = [];
    for (const w of words) {
      if (cur.length && (cur.length >= 3 || [...cur, w].join(" ").length > 18)) {
        chunks.push(cur);
        cur = [];
      }
      cur.push(w);
    }
    if (cur.length) chunks.push(cur);
    const letters = words.reduce((a, w) => a + w.length + 1, 0);
    let t = line.at;
    for (const c of chunks) {
      const share = c.reduce((a, w) => a + w.length + 1, 0) / letters;
      const dur = share * line.seconds;
      const body = c.map((w) => `{\\k${Math.max(1, Math.round(((w.length + 1) / letters) * line.seconds * 100))}}${escAss(w)}`).join(" ");
      events.push(`Dialogue: 0,${assTime(t)},${assTime(t + dur)},Cap,,0,0,0,,{\\fad(60,40)}${body}`);
      t += dur;
    }
  }
  return head + events.join("\n") + "\n";
}

// ------------------------------------------------------------------ video
function zoompan(motion: (typeof MOTIONS)[number], frames: number) {
  const p = `on/${frames}`;
  if (motion === "in") return `z='1+0.10*${p}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
  if (motion === "out") return `z='1.10-0.10*${p}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
  if (motion === "left") return `z='1.08':x='(iw-iw/zoom)*${p}':y='ih/2-(ih/zoom/2)'`;
  return `z='1.08':x='(iw-iw/zoom)*(1-${p})':y='ih/2-(ih/zoom/2)'`;
}

function run(bin: string, args: string[], timeoutMs = 240_000) {
  return new Promise<void>((resolve, reject) => {
    const p = spawn(bin, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    const err: Buffer[] = [];
    const timer = setTimeout(() => p.kill("SIGKILL"), timeoutMs);
    p.stderr.on("data", (d) => err.push(d));
    p.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    p.on("close", (code) => {
      clearTimeout(timer);
      code === 0 ? resolve() : reject(new Error(`ffmpeg: ${Buffer.concat(err).toString().slice(-600) || code}`));
    });
  });
}

/**
 * Renders the Reel. `scenes[i].image` and `endCard` are files in `dir`; the voice track and the
 * captions are written there too. Returns the path of the MP4.
 */
export async function composeReel({
  ffmpeg,
  dir,
  scenes,
  endCard,
  endSeconds = 2.6,
  voiceWav,
  captions,
  fontsDir,
  threads = 2,
}: {
  ffmpeg: string;
  dir: string;
  scenes: { image: string; seconds: number }[];
  endCard: string;
  endSeconds?: number;
  voiceWav: Buffer;
  captions: string;
  fontsDir: string;
  threads?: number;
}) {
  const durations = [...scenes.map((s) => s.seconds), endSeconds];
  const { starts, total } = timeline(durations);
  await writeFile(path.join(dir, "voice.wav"), voiceWav);
  await writeFile(path.join(dir, "captions.ass"), captions, "utf8");
  const args: string[] = [];
  for (const s of scenes) args.push("-i", s.image);
  args.push("-loop", "1", "-t", String(endSeconds), "-i", endCard);
  args.push("-i", "voice.wav");
  const parts: string[] = [];
  scenes.forEach((s, i) => {
    const frames = Math.round(s.seconds * FPS);
    parts.push(`[${i}:v]scale=${W * 1.5}:${H * 1.5}:force_original_aspect_ratio=increase,crop=${W * 1.5}:${H * 1.5},zoompan=${zoompan(MOTIONS[i % MOTIONS.length], frames)}:d=${frames}:s=${W}x${H}:fps=${FPS},setsar=1,format=yuv420p[s${i}]`);
  });
  const n = scenes.length;
  parts.push(`[${n}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,format=yuv420p[s${n}]`);
  let acc = "s0";
  for (let i = 1; i <= n; i++) {
    const offset = (starts[i]).toFixed(3);
    parts.push(`[${acc}][s${i}]xfade=transition=${i === n ? "fade" : TRANSITIONS[(i - 1) % TRANSITIONS.length]}:duration=${T}:offset=${offset}[x${i}]`);
    acc = `x${i}`;
  }
  parts.push(`[${acc}]ass=captions.ass:fontsdir=${fontsDir.replace(/[:\\]/g, "\\$&")}[v]`);
  args.push(
    "-filter_complex",
    parts.join(";"),
    "-map",
    "[v]",
    "-map",
    `${n + 1}:a`,
    "-t",
    total.toFixed(3),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "21",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(FPS),
    "-threads",
    String(threads),
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-ar",
    "48000",
    "-movflags",
    "+faststart",
    "reel.mp4",
  );
  await new Promise<void>((resolve, reject) => {
    // ffmpeg reads the inputs relative to the work folder.
    const p = spawn(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd: dir, stdio: ["ignore", "ignore", "pipe"] });
    const err: Buffer[] = [];
    const timer = setTimeout(() => p.kill("SIGKILL"), 250_000);
    p.stderr.on("data", (d) => err.push(d));
    p.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    p.on("close", (code) => {
      clearTimeout(timer);
      code === 0 ? resolve() : reject(new Error(`ffmpeg: ${Buffer.concat(err).toString().slice(-700) || code}`));
    });
  });
  return { file: path.join(dir, "reel.mp4"), seconds: total, starts };
}

export { run as runFfmpeg };
