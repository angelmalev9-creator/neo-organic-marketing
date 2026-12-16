import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Analysis } from "./db/schema";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";

function client() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY не е зададен.");
  return new Anthropic();
}

/** Free-form research with web search + fetch; returns the model's final text. */
async function research(prompt: string, maxSearches = 8): Promise<string> {
  const anthropic = client();
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: prompt }];
  for (let i = 0; i < 6; i++) {
    const stream = anthropic.beta.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      tools: [
        { type: "web_search_20260318", name: "web_search", max_uses: maxSearches },
        { type: "web_fetch_20260318", name: "web_fetch", max_uses: 6 },
      ],
      messages,
    });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") throw new Error("AI отказа заявката.");
    if (msg.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: msg.content });
      continue;
    }
    return msg.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
  }
  throw new Error("Проучването не приключи навреме.");
}

async function structure<T extends z.ZodType>(schema: T, instructions: string, input: string): Promise<z.infer<T>> {
  const res = await client().messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low", format: zodOutputFormat(schema) },
    messages: [{ role: "user", content: `${instructions}\n\n<material>\n${input}\n</material>` }],
  });
  if (res.stop_reason === "refusal") throw new Error("AI отказа заявката.");
  if (!res.parsed_output) throw new Error("AI не върна валиден отговор.");
  return res.parsed_output as z.infer<T>;
}

const AnalysisSchema = z.object({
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
Study the business "${name}" at ${websiteUrl}. Fetch the website (home page and the most relevant product/service/pricing pages).
Then search the web for what is happening right now in this niche (in the business's market and language: ${language}).

Report, with specifics drawn from what you read:
1. What the business sells, to whom, price level, unique angle.
2. 3-5 customer segments and what each wants.
3. The most common problems these customers have.
4. The main reasons people hesitate or don't buy (objections), and how to answer each.
5. 5-8 current trends, news or discussions in the niche from the last few months, each with its source URL.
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
    10,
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
