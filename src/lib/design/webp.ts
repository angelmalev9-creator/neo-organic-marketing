import "server-only";
import { spawn } from "node:child_process";

// Many sites serve their logo as WebP (or AVIF). The logo cleaner reads PNG, so the file is
// turned into a PNG with its transparency kept, by the ffmpeg that also puts the Reels together.

export const isWebp = (b: Buffer) => b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP";
export const isJpegFile = (b: Buffer) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
export const isAvif = (b: Buffer) => b.length > 12 && b.toString("latin1", 4, 8) === "ftyp" && /avi[fs]/.test(b.toString("latin1", 8, 12));

async function ffmpegBin() {
  const mod = (await import("ffmpeg-static")) as unknown as { default?: string | null } | string;
  const p = typeof mod === "string" ? mod : mod.default;
  if (!p) throw new Error("ffmpeg is not available");
  return p;
}

/** The first frame of a WebP, AVIF or JPEG image as a PNG (with alpha), or null. */
export async function toPng(buf: Buffer): Promise<Buffer | null> {
  if (!isWebp(buf) && !isAvif(buf) && !isJpegFile(buf)) return null;
  const bin = await ffmpegBin().catch(() => null);
  if (!bin) return null;
  const input = isWebp(buf) ? ["-f", "webp_pipe"] : [];
  return new Promise((resolve) => {
    const p = spawn(bin, ["-hide_banner", "-loglevel", "error", ...input, "-i", "pipe:0", "-frames:v", "1", "-pix_fmt", "rgba", "-f", "image2pipe", "-vcodec", "png", "pipe:1"], { stdio: ["pipe", "pipe", "ignore"] });
    const out: Buffer[] = [];
    const timer = setTimeout(() => p.kill("SIGKILL"), 15_000);
    p.stdout.on("data", (d: Buffer) => out.push(d));
    p.on("error", () => resolve(null));
    p.on("close", (code) => {
      clearTimeout(timer);
      const png = Buffer.concat(out);
      resolve(code === 0 && png.length > 8 ? png : null);
    });
    p.stdin.on("error", () => {});
    p.stdin.end(buf);
  });
}
