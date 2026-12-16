import "server-only";

// Gemini models available to this API key, and the picture model NEO uses for post heroes.
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";

// Same preference as NEO (neo-workflows video-thumbnails.js): the best picture model first.
export const GEMINI_IMAGE_MODELS = {
  pro: ["gemini-3-pro-image", "gemini-3-pro-image-preview", "gemini-nano-banana-2.1", "gemini-3.1-flash-image", "gemini-3.1-flash-image-preview", "gemini-2.5-flash-image"],
  fast: ["gemini-nano-banana-2.1", "gemini-3.1-flash-image", "gemini-3.1-flash-image-preview", "gemini-3.1-flash-lite-image", "gemini-2.5-flash-image", "gemini-3-pro-image"],
};
const TEXT_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.1-flash", "gemini-3-flash", "gemini-3-flash-preview", "gemini-2.5-flash"];

export class GeminiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

function key() {
  const k = (process.env.GEMINI_API_KEY ?? "").trim();
  if (!k) throw new GeminiError("GEMINI_API_KEY не е зададен.", 409);
  return k;
}

async function geminiJson(url: string, body?: unknown, timeoutMs = 120_000) {
  const r = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "x-goog-api-key": key(), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(body ? timeoutMs : 20_000),
  });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string } };
  if (!r.ok) throw new GeminiError(j?.error?.message || `Gemini HTTP ${r.status}`, r.status);
  return j;
}

type ModelInfo = { name: string; methods: string[] };
let cache: { at: number; models: ModelInfo[] } | null = null;

export async function listModels(): Promise<ModelInfo[]> {
  if (cache && Date.now() - cache.at < 3600_000) return cache.models;
  const models: ModelInfo[] = [];
  let page = "";
  for (let i = 0; i < 5; i++) {
    const j = (await geminiJson(`${GEMINI}/models?pageSize=200${page ? "&pageToken=" + encodeURIComponent(page) : ""}`)) as {
      models?: { name?: string; supportedGenerationMethods?: string[] }[];
      nextPageToken?: string;
    };
    for (const m of j.models ?? []) models.push({ name: String(m.name ?? "").replace(/^models\//, ""), methods: m.supportedGenerationMethods ?? [] });
    if (!j.nextPageToken) break;
    page = j.nextPageToken;
  }
  cache = { at: Date.now(), models };
  return models;
}

const version = (n: string) => Number((n.match(/gemini-(\d+(?:\.\d+)?)/) ?? [])[1] ?? 0);

/** The text model: GEMINI_MODEL when the key has it, else the newest Flash model. */
export async function textModel(): Promise<string> {
  const wanted = process.env.GEMINI_MODEL?.trim();
  let names: string[] = [];
  try {
    names = (await listModels()).filter((m) => m.methods.includes("generateContent")).map((m) => m.name);
  } catch {
    return wanted || TEXT_MODELS[0];
  }
  if (wanted && names.includes(wanted)) return wanted;
  const known = TEXT_MODELS.find((m) => names.includes(m));
  if (known) return known;
  const flash = names.filter((n) => /^gemini-[\d.]+-flash$/.test(n)).sort((a, b) => version(b) - version(a));
  return flash[0] || wanted || TEXT_MODELS[0];
}

export async function imageModel(quality: "pro" | "fast" = "pro"): Promise<string> {
  const wanted = GEMINI_IMAGE_MODELS[quality];
  let names: string[] = [];
  try {
    names = (await listModels()).map((m) => m.name);
  } catch (e) {
    if (e instanceof GeminiError && [400, 401, 403].includes(e.status)) throw new GeminiError("Gemini не прие API ключа.", e.status);
  }
  return wanted.find((m) => names.includes(m)) || names.find((n) => /flash-image|pro-image|nano-banana/.test(n)) || wanted[0];
}

function findImage(node: unknown, depth = 0): { mime: string; data: string } | null {
  if (!node || typeof node !== "object" || depth > 12) return null;
  const n = node as Record<string, unknown>;
  const inline = (n.inlineData ?? n.inline_data) as { data?: string; mimeType?: string; mime_type?: string } | undefined;
  if (inline && typeof inline.data === "string" && inline.data.length > 500) return { mime: inline.mimeType || inline.mime_type || "image/png", data: inline.data };
  for (const v of Array.isArray(node) ? node : Object.values(n)) {
    const hit = findImage(v, depth + 1);
    if (hit) return hit;
  }
  return null;
}

/** Paints one picture with Gemini. Tries the best model, then a faster one. */
export async function geminiImage({ prompt, aspectRatio = "4:5", refs = [] }: { prompt: string; aspectRatio?: string; refs?: { data: Buffer; mime: string }[] }) {
  let last: unknown = null;
  for (const quality of ["pro", "fast"] as const) {
    const model = await imageModel(quality);
    try {
      const j = await geminiJson(`${GEMINI}/models/${encodeURIComponent(model)}:generateContent`, {
        contents: [{ role: "user", parts: [{ text: prompt }, ...refs.slice(0, 3).map((r) => ({ inline_data: { mime_type: r.mime, data: r.data.toString("base64") } }))] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio } },
      });
      const hit = findImage(j);
      if (hit) return { data: Buffer.from(hit.data, "base64"), mime: hit.mime, model };
      last = new GeminiError("Gemini не върна картинка (може да е отказал заявката).");
    } catch (e) {
      last = e;
      if (e instanceof GeminiError && (e.status === 401 || e.status === 403 || e.status === 409)) break;
    }
  }
  if (last instanceof GeminiError && last.status === 429) throw new GeminiError("Gemini: изчерпан лимит за картинки. Ще опитаме пак по-късно.", 429);
  throw last instanceof Error ? last : new GeminiError("Gemini не върна картинка.");
}

// ------------------------------------------------------------------ voice
const TTS_MODELS = ["gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts", "gemini-3-flash-tts", "gemini-2.5-pro-preview-tts", "gemini-2.5-pro-tts"];

export async function speechModel(): Promise<string> {
  let names: string[] = [];
  try {
    names = (await listModels()).map((m) => m.name);
  } catch {}
  return TTS_MODELS.find((m) => names.includes(m)) || names.find((n) => /tts/.test(n) && /flash/.test(n)) || names.find((n) => /tts/.test(n)) || TTS_MODELS[0];
}

/**
 * A voice-over line read by Gemini's speech model. Returns raw 16-bit mono PCM and its rate.
 * `style` tells the voice how to read (natural language, e.g. "warm and confident").
 */
export async function geminiSpeech(text: string, { voice = "Kore", style = "" }: { voice?: string; style?: string } = {}) {
  const model = await speechModel();
  const j = await geminiJson(
    `${GEMINI}/models/${encodeURIComponent(model)}:generateContent`,
    {
      contents: [{ role: "user", parts: [{ text: style ? `${style}:\n${text}` : text }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    },
    90_000,
  );
  const hit = findImage(j); // the same inline-data search finds the audio part
  if (!hit) throw new GeminiError("Gemini не върна глас.");
  let rate = Number((hit.mime.match(/rate=(\d+)/) ?? [])[1] ?? 24000);
  let pcm = Buffer.from(hit.data, "base64");
  if (pcm.subarray(0, 4).toString("latin1") === "RIFF") {
    // A WAV file: its rate from the header, its samples after it.
    rate = pcm.readUInt32LE(24);
    const at = pcm.indexOf("data", 12, "latin1");
    pcm = pcm.subarray(at + 8);
  }
  return { pcm, rate, seconds: pcm.length / 2 / rate, model };
}
