import "server-only";
import { ApiError, FinishReason, GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from "@google/genai";
import { z } from "zod";
import type { Analysis } from "./db/schema";
import { textModel } from "./gemini";

const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL ?? "gemini-2.5-flash";

export function aiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

function client() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY не е зададен.");
  return new GoogleGenAI({ apiKey });
}

/** Calls the main model; on overload, rate limit or a missing model, tries the fallback model once. */
export async function generate(params: Omit<GenerateContentParameters, "model">): Promise<GenerateContentResponse> {
  const ai = client();
  const model = await textModel();
  try {
    return await ai.models.generateContent({ ...params, model });
  } catch (e) {
    const retryable = e instanceof ApiError && (e.status === 404 || e.status === 429 || e.status >= 500);
    if (!retryable || FALLBACK_MODEL === model) throw e;
    return ai.models.generateContent({ ...params, model: FALLBACK_MODEL });
  }
}

export function textOf(res: GenerateContentResponse): string {
  const candidate = res.candidates?.[0];
  if (res.promptFeedback?.blockReason || candidate?.finishReason === FinishReason.SAFETY) {
    throw new Error("AI отказа заявката.");
  }
  const text = res.text?.trim();
  if (!text) throw new Error("AI не върна отговор.");
  return text;
}

/** Free-form research with Google Search and page reading; returns the model's text plus the sources it used. */
export async function research(prompt: string): Promise<string> {
  const res = await generate({
    contents: prompt,
    config: { tools: [{ googleSearch: {} }, { urlContext: {} }] },
  });
  const text = textOf(res);
  const sources = (res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [])
    .map((c) => c.web)
    .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
    .map((w) => `- ${w.title ?? ""} ${w.uri}`.trim());
  return sources.length ? `${text}\n\nSources:\n${[...new Set(sources)].join("\n")}` : text;
}

export function jsonSchemaFor(schema: z.ZodType) {
  const { $schema: _drop, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  void _drop;
  return rest;
}

export async function structure<T extends z.ZodType>(schema: T, instructions: string, input: string): Promise<z.infer<T>> {
  const res = await generate({
    contents: `${instructions}\n\n<material>\n${input}\n</material>`,
    config: { responseMimeType: "application/json", responseJsonSchema: jsonSchemaFor(schema) },
  });
  let data: unknown;
  try {
    data = JSON.parse(textOf(res));
  } catch (e) {
    if (e instanceof SyntaxError) throw new Error("AI не върна валиден отговор.");
    throw e;
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new Error("AI не върна валиден отговор.");
  return parsed.data;
}

export const AnalysisSchema = z.object({
  summary: z.string(),
  audience: z.array(z.object({ segment: z.string(), description: z.string() })),
  problems: z.array(z.string()),
  objections: z.array(z.object({ objection: z.string(), answer: z.string() })),
  trends: z.array(z.object({ trend: z.string(), why: z.string(), source: z.string() })),
  keywords: z.array(z.string()),
  tone: z.string(),
  contentIdeas: z.array(z.string()),
});

export async function analyzeBusiness(websiteUrl: string, name: string, language: string): Promise<Analysis> {
  const today = new Date().toISOString().slice(0, 10);
  const notes = await research(
    `Today is ${today}. You are a senior organic-marketing strategist.
Study the business "${name}" at ${websiteUrl}. Read the website (home page and the most relevant product/service/pricing pages).
Then search the web for what is happening right now in this niche (in the business's market and language: ${language}).

Report, with specifics drawn from what you read:
1. What the business sells, to whom, price level, unique angle.
2. 3-5 customer segments and what each wants.
3. The most common problems these customers have.
4. The main reasons people hesitate or don't buy (objections), and how to answer each.
5. 5-8 current trends, news or discussions in the niche from the last few months, each with the full URL of its source page written out.
6. Keywords and phrases customers actually use.
7. The brand's tone of voice.
8. 10 concrete organic content ideas (short videos and posts) that address the problems and objections.`,
  );
  const out = await structure(
    AnalysisSchema,
    `Turn this research into the JSON structure. Write all text values in the language with code "${language}". Keep source URLs as they are.`,
    notes,
  );
  return out;
}

const PostsSchema = z.object({
  posts: z.array(
    z.object({ hook: z.string(), body: z.string(), hashtags: z.string(), angle: z.string() }),
  ),
});

export async function generatePosts(analysis: Analysis, name: string, language: string, count = 8) {
  const out = await structure(
    PostsSchema,
    `Write ${count} ready-to-publish organic social posts for the business "${name}", in the language with code "${language}".
Each post: a scroll-stopping first-line hook, a body of 2-5 short lines that speaks to one customer problem, objection or current trend from the analysis, a soft call to action, and 3-6 relevant hashtags (space separated).
"angle" names the problem, objection or trend it targets. Vary the angles. No clickbait lies, no fake scarcity.`,
    JSON.stringify(analysis),
  );
  return out.posts;
}

export async function captionForVideo(analysis: Analysis | null, name: string, language: string, videoTitle: string) {
  const out = await structure(
    z.object({ caption: z.string() }),
    `Write one social caption (max 600 characters) in the language with code "${language}" for a short video of the business "${name}".
The video file is titled "${videoTitle}". Start with a hook, address one customer problem or objection, end with a soft call to action and 3-5 hashtags.`,
    analysis ? JSON.stringify(analysis) : `Business: ${name}`,
  );
  return out.caption;
}

const ForumsSchema = z.object({
  forums: z.array(
    z.object({
      name: z.string(),
      url: z.string(),
      signupUrl: z.string(),
      platform: z.enum(["discourse", "telegram", "reddit", "other"]),
      language: z.string(),
      reason: z.string(),
    }),
  ),
});

export async function findForums(analysis: Analysis | null, name: string, websiteUrl: string, language: string) {
  const notes = await research(
    `Find 10-15 active online communities where potential customers of the business "${name}" (${websiteUrl}) discuss topics related to its niche, in its market and language (${language}) first, then international ones.
Include forums (especially Discourse-based forums), Telegram groups/channels and subreddits. Skip Facebook groups.
For each: name, main URL, the URL of its registration/sign-up page, the platform (discourse, telegram, reddit or other; check the page footer or markup for Discourse), its language, and one sentence on why it fits and what kind of posts are allowed there (note any rules against self-promotion).
${analysis ? `Business context: ${analysis.summary}\nKeywords: ${analysis.keywords.join(", ")}` : ""}`,
  );
  const out = await structure(
    ForumsSchema,
    `Turn this research into the JSON list. Use absolute URLs. If no specific sign-up URL is known, use the main URL. Write "reason" in the language with code "${language}".`,
    notes,
  );
  return out.forums;
}

const NewsletterSchema = z.object({
  subject: z.string(),
  preheader: z.string(),
  intro: z.string(),
  sections: z.array(z.object({ title: z.string(), text: z.string() })),
  closing: z.string(),
});

export async function writeNewsletter(
  analysis: Analysis | null,
  name: string,
  language: string,
  videos: { title: string; caption: string; url: string }[],
) {
  return structure(
    NewsletterSchema,
    `Write this week's short email newsletter for subscribers of the business "${name}", in the language with code "${language}".
Tone: helpful expert, warm, no hype, no fake urgency. Subject under 60 characters. Preheader under 90.
Intro: 2-3 sentences. Then 2-3 short sections of practical value for customers (answer a common problem or objection, or explain a current trend from the analysis), 2-4 sentences each.
Closing: one sentence inviting them to watch this week's videos and reply with questions.
Do not include links or video titles; they are added separately.`,
    JSON.stringify({ analysis, videosThisWeek: videos.map((v) => ({ title: v.title, caption: v.caption.slice(0, 300) })) }),
  );
}
