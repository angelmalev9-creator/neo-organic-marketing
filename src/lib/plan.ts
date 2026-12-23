import "server-only";
import { and, asc, desc, eq, gt, gte, inArray, isNotNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { del, put } from "@vercel/blob";
import { db, schema } from "./db";
import type { Business, Connection, PlanPost, PlanResult } from "./db/schema";
import { accessMap, requireAccess } from "./billing";
import { dayKey, freeDays, lessons, planSince, planSlots, postNumbers, statsDue } from "./plan-math";
import { aiConfigured } from "./ai";
import { geminiImage } from "./gemini";
import { HERO_LOGIC_OK, learnBusiness, posterBrief, reviewHero, writeMonthlyPlan, writeSimilarPost } from "./plan-ai";
import { fitLayout, heroAspect, heroPrompt, isLayout, keepStated, layoutToAvoid, normalizePost, OTHER_LAYOUT, pickLook, tonesFor, type Layout, type Look, type PosterSpec } from "./design/style";
import { logoGround, renderPoster, type HeroImage, type LogoImage } from "./design/render";
import { findLogo, type LogoAsset } from "./design/logo";
import { scanSite } from "./site-scan";
import type { BrandKit } from "./db/schema";
import { decrypt } from "./crypto";
import { facebookPostStats, publishFacebookPhoto, publishInstagramImage } from "./channels/meta";
import { facebookPage, instagram } from "./channels/meta";
import { buildReelAssets, renderReel, type ReelAssets } from "./video/reel";
import type { ContentItem, Publication } from "./db/schema";
import type { Stats } from "./channels/types";
import { youtube } from "./channels/youtube";
import { tokenFor } from "./publisher";

// The monthly plan: NEO learns the business, writes a month of posts, designs a 4:5 visual
// for each one and publishes them on the business's Facebook Page and Instagram on time.

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const PLAN_KINDS = ["facebook_page", "instagram", "youtube"];
/** Networks that take only the plan's videos (YouTube gets the Reels as Shorts). */
export const VIDEO_ONLY_KINDS = ["youtube"];
// Without a choice the plan goes to every connected Facebook Page, Instagram account and
// YouTube channel (YouTube gets only the Reels).
const DEFAULT_KINDS = ["facebook_page", "instagram", "youtube"];

async function loadBusiness(id: string) {
  const [b] = await db.select().from(schema.businesses).where(eq(schema.businesses.id, id));
  if (!b) throw new Error("Бизнесът не е намерен.");
  return b;
}

// ------------------------------------------------------------------ learning
/** NEO learns the business from its website and market (analysis + brand kit). */
export async function learn(bizId: string) {
  const b = await loadBusiness(bizId);
  await requireAccess(b.id);
  await db.update(schema.businesses).set({ analysisStatus: "running", analysisError: null }).where(eq(schema.businesses.id, b.id));
  try {
    const { analysis, brand, logo } = await learnBusiness(b.websiteUrl, b.name, b.language);
    // A logo the owner uploaded stays; otherwise the one found on the site.
    const own = b.brand?.logoInfo?.own ? b.brand.logoInfo : null;
    brand.logoInfo = own ?? (logo ? await storeLogo(b.id, logo) : null);
    brand.logoChecked = new Date().toISOString();
    await db.update(schema.businesses).set({ analysis, brand, analysisStatus: "done", analyzedAt: new Date() }).where(eq(schema.businesses.id, b.id));
    return { analysis, brand };
  } catch (e) {
    await db.update(schema.businesses).set({ analysisStatus: "failed", analysisError: msg(e) }).where(eq(schema.businesses.id, b.id));
    throw e;
  }
}

// ------------------------------------------------------------------ the logo
export async function storeLogo(bizId: string, logo: LogoAsset, own = false): Promise<NonNullable<BrandKit["logoInfo"]>> {
  const ext = logo.info.kind === "svg" ? "svg" : logo.info.kind === "png" ? "png" : "jpg";
  const url = await upload(`brand/${bizId}/logo.${ext}`, logo.data, logo.mime);
  return { ...logo.info, url, ...(own ? { own: true } : {}) };
}

/** Draws every upcoming visual again with the brand's current logo (same pictures, same words). */
export async function redrawUpcoming(bizId: string, budgetMs = 240_000) {
  const started = Date.now();
  const rows = await db
    .select({ id: schema.planPosts.id })
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.businessId, bizId), inArray(schema.planPosts.status, ["draft", "approved"]), eq(schema.planPosts.visualStatus, "done")))
    // The ones redrawn longest ago first, so a second run finishes what the first one could not.
    .orderBy(asc(schema.planPosts.updatedAt));
  let done = 0;
  for (const r of rows) {
    if (Date.now() - started > budgetMs) break;
    try {
      await redrawPostVisual(r.id, {});
      done++;
    } catch {}
  }
  return { done, total: rows.length };
}

/** The brand's cleaned logo for drawing; looked for on the site once when the brand has none yet. */
async function logoFor(b: Business): Promise<LogoImage | null> {
  let info = b.brand?.logoInfo ?? null;
  if (!info && b.brand && !b.brand.logoChecked) {
    try {
      const scan = await scanSite(b.websiteUrl);
      const found = await findLogo(scan.logos);
      info = found ? await storeLogo(b.id, found) : null;
    } catch {
      info = null;
    }
    await db
      .update(schema.businesses)
      .set({ brand: { ...b.brand, logoInfo: info, logoChecked: new Date().toISOString() } })
      .where(eq(schema.businesses.id, b.id));
  }
  if (!info?.url) return null;
  try {
    const r = await fetch(info.url, { signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return null;
    return { data: Buffer.from(await r.arrayBuffer()), info };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ the plan
/** Publishing times on days that hold no post yet. */
function openSlots(slots: Date[], taken: Date[], timezone: string) {
  const busy = new Set(taken.map((t) => dayKey(t, timezone)));
  return slots.filter((s) => !busy.has(dayKey(s, timezone)));
}

/** Days before the last planned post that should have one by the plan's settings, and do not. */
export function openDays(b: Pick<Business, "planPostsPerWeek" | "planTime" | "timezone">, taken: Date[], now = new Date()) {
  const last = Math.max(0, ...taken.map((t) => t.getTime()));
  return openSlots(planSlots(b, now, 30), taken, b.timezone).filter((s) => s.getTime() < last).length;
}

/**
 * Writes the next 30 days of posts (after the last planned one) and starts the autopilot. With
 * `fill` it writes posts only for the free days before the last planned one (after moving to a busier plan).
 */
export async function createMonthlyPlan(bizId: string, { onlyIfEndsBefore, fill = false }: { onlyIfEndsBefore?: Date; fill?: boolean } = {}) {
  const { limits } = await requireAccess(bizId);
  const stored = await loadBusiness(bizId);
  // Never more than the subscription includes, whatever the settings say.
  const b = { ...stored, planPostsPerWeek: Math.min(stored.planPostsPerWeek || 4, limits.postsPerWeek), planVideosPerWeek: Math.min(stored.planVideosPerWeek ?? 1, limits.videosPerWeek) };
  if (!b.analysis || !b.brand) throw new Error("Първо AI трябва да научи бизнеса.");
  const claimed = await db
    .update(schema.businesses)
    .set({ planStatus: "running", planError: null, planStartedAt: new Date() })
    .where(
      and(
        eq(schema.businesses.id, b.id),
        // a run that died (timeout) never blocks the plan for more than 6 minutes
        or(ne(schema.businesses.planStatus, "running"), lt(schema.businesses.planStartedAt, new Date(Date.now() - 6 * 60_000)), sql`${schema.businesses.planStartedAt} is null`),
      ),
    )
    .returning({ id: schema.businesses.id });
  if (!claimed.length) return 0;
  try {
    const [last] = await db
      .select({ at: sql<Date | null>`max(${schema.planPosts.scheduledAt})` })
      .from(schema.planPosts)
      .where(and(eq(schema.planPosts.businessId, b.id), ne(schema.planPosts.status, "skipped")));
    const lastAt = last?.at ? new Date(last.at) : null;
    // An extension never adds a month to a plan that still runs for longer.
    if (onlyIfEndsBefore && lastAt && lastAt > onlyIfEndsBefore) {
      await db.update(schema.businesses).set({ planStatus: "done" }).where(eq(schema.businesses.id, b.id));
      return 0;
    }
    const from = !fill && lastAt && lastAt.getTime() > Date.now() ? lastAt : new Date();
    let slots = planSlots(b, from, 30);
    if (fill) slots = openSlots(slots, await takenDates(b.id), b.timezone).filter((s) => !!lastAt && s < lastAt);
    if (!slots.length) throw new Error(fill ? "Няма свободни дни в плана." : "Няма дати за публикуване.");
    const recent = (
      await db
        .select({ caption: schema.planPosts.caption })
        .from(schema.planPosts)
        .where(and(eq(schema.planPosts.businessId, b.id), inArray(schema.planPosts.status, ["published", "approved", "draft"])))
        .orderBy(desc(schema.planPosts.scheduledAt))
        .limit(12)
    ).map((r) => r.caption);
    const rejected = (
      await db
        .select({ caption: schema.planPosts.caption })
        .from(schema.planPosts)
        .where(and(eq(schema.planPosts.businessId, b.id), eq(schema.planPosts.status, "skipped"), sql`${schema.planPosts.error} is null`))
        .orderBy(desc(schema.planPosts.updatedAt))
        .limit(6)
    ).map((r) => r.caption);
    const targets = await planTargets(b);
    const { best, weak } = await planLessons(b.id);
    const posts = await writeMonthlyPlan({
      name: b.name,
      website: b.websiteUrl,
      language: b.language,
      timezone: b.timezone,
      analysis: b.analysis,
      brand: b.brand,
      slots,
      instagram: !targets.length || targets.some((t) => t.kind === "instagram"),
      recent,
      rejected,
      best: best.map(lessonLine),
      weak: weak.map(lessonLine),
    });
    if (!posts.length) throw new Error("AI не върна публикации.");
    // Some posts of every week are Reels (voice-over, captions, cuts): spread evenly.
    const perWeek = Math.min(7, Math.max(1, b.planPostsPerWeek || 4));
    const videos = Math.min(perWeek, Math.max(0, b.planVideosPerWeek ?? 1));
    const isVideo = (i: number) => videos > 0 && Math.floor(((i + 1) * videos) / perWeek) > Math.floor((i * videos) / perWeek);
    await db.insert(schema.planPosts).values(
      posts.map((p, i) => ({
        businessId: b.id,
        scheduledAt: slots[i],
        format: isVideo(i) ? "video" : "image",
        status: b.planAutoApprove ? "approved" : "draft",
        topic: p.topic,
        pillar: p.pillar,
        caption: p.caption,
        imageIdea: p.imageIdea,
      })),
    );
    await db.update(schema.businesses).set({ planStatus: "done", planActive: true }).where(eq(schema.businesses.id, b.id));
    return posts.length;
  } catch (e) {
    await db.update(schema.businesses).set({ planStatus: "failed", planError: msg(e) }).where(eq(schema.businesses.id, b.id));
    throw e;
  }
}

// ------------------------------------------------------------------ visuals
async function recentDesigns(bizId: string, except: string) {
  const rows = await db
    .select({ design: schema.planPosts.design })
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.businessId, bizId), eq(schema.planPosts.visualStatus, "done"), ne(schema.planPosts.id, except)))
    .orderBy(desc(schema.planPosts.updatedAt))
    .limit(12);
  return rows
    .map((r) => (r.design as { spec?: PosterSpec } | null)?.spec)
    .filter((s): s is PosterSpec => !!s)
    .map((s) => ({ layout: s.layout as string, look: s.look as Look }));
}

async function upload(path: string, data: Buffer, contentType: string) {
  const r = await put(path, data, { access: "public", contentType, addRandomSuffix: true });
  return r.url;
}
async function dropBlobs(urls: (string | null | undefined)[]) {
  const list = urls.filter((u): u is string => !!u && /\.blob\.vercel-storage\.com\//.test(u));
  if (list.length) await del(list).catch(() => {});
}

const extOf = (mime: string) => (/png/.test(mime) ? "png" : /webp/.test(mime) ? "webp" : "jpg");

/** Visuals are the costly part: only with a trial or a subscription, and only for posts before its end. */
export async function mayDraw(postId: string) {
  const [p] = await db.select().from(schema.planPosts).where(eq(schema.planPosts.id, postId));
  if (!p) return;
  const access = await requireAccess(p.businessId);
  if (access.visualsUntil && p.scheduledAt >= access.visualsUntil) throw new Error(access.plan ? "Тази публикация е след края на абонамента." : "Тази визия се рисува, щом изберете план от „Абонамент“.");
  // A Reel is made in two steps; the second one is never refused.
  const video = (p.design as { video?: { scenes?: unknown[]; rendered?: boolean } } | null)?.video;
  const halfway = p.format === "video" && !!video?.scenes?.length && !video.rendered;
  if (access.state === "trial" && !halfway && p.visualAttempts >= TRIAL_ATTEMPTS) throw new Error("В пробния период една визия се прерисува само няколко пъти. С абонамент няма такъв лимит.");
}
const TRIAL_ATTEMPTS = 6;

/** Claims a post's visual so two workers never design the same post at once. */
async function claimVisual(postId: string) {
  const [p] = await db
    .update(schema.planPosts)
    .set({ visualStatus: "running", visualStartedAt: new Date(), visualAttempts: sql`${schema.planPosts.visualAttempts} + 1`, visualError: null })
    .where(and(eq(schema.planPosts.id, postId), or(ne(schema.planPosts.visualStatus, "running"), lt(schema.planPosts.visualStartedAt, new Date(Date.now() - 8 * 60_000)))))
    .returning();
  return p ?? null;
}

/**
 * Designs one post's visual the NEO way: the art director writes the poster (layout, words,
 * real numbers only), Gemini paints the hero in the brand's look, the quality editor checks
 * it (one repaint when something makes no sense), and the poster is drawn in code at 4:5.
 */
export async function designPostVisual(postId: string, { variant = 0, avoid = "" }: { variant?: number; avoid?: string } = {}) {
  await mayDraw(postId);
  const post = await claimVisual(postId);
  if (!post) return null;
  if (post.format === "video") return designReel(post);
  try {
    const b = await loadBusiness(post.businessId);
    const brand = b.brand;
    const recent = await recentDesigns(b.id, post.id);
    const brief = keepStated(
      await posterBrief({
        brandName: b.name,
        industry: brand?.industry ?? "",
        website: b.websiteUrl,
        phone: brand?.phone ?? "",
        post: { caption: post.caption, imageIdea: post.imageIdea },
        avoid,
        recentLayouts: recent.map((r) => r.layout),
      }),
      post.caption,
    );
    const accent = brand?.accent || brief.accent || "#2f6fed";
    // The whole visual's background suits the brand's logo: a logo made for a light header gets
    // light visuals (the dark stage and the dark photo become their light counterparts).
    const logo = await logoFor(b);
    const need = await logoGround(logo).catch(() => "any" as const);
    let layout: Layout = isLayout(brief.layout) ? brief.layout : "panel";
    if (layout === layoutToAvoid(recent)) layout = OTHER_LAYOUT[layout];
    layout = fitLayout(layout, need);
    let hero: HeroImage | null = null;
    let heroNote: Record<string, unknown> = {};
    if (layout !== "type" && aiConfigured()) {
      const style = [brand?.style, brand?.avoid && `Avoid: ${brand.avoid}`].filter(Boolean).join(" ");
      const prompt = heroPrompt({ layout, hero: brief.hero ?? "", accent, business: brand?.industry ?? "", style, variant });
      try {
        let img = await geminiImage({ prompt, aspectRatio: heroAspect(layout) });
        let review = await reviewHero({ caption: post.caption }, brief.hero ?? "", img);
        if (review && review.logic < HERO_LOGIC_OK) {
          const again = await geminiImage({ prompt: `${prompt}\nAn earlier attempt had these mistakes; avoid them: ${review.problems.join("; ")}`, aspectRatio: heroAspect(layout) }).catch(() => null);
          const second = again ? await reviewHero({ caption: post.caption }, brief.hero ?? "", again) : null;
          if (again && (!second || second.logic >= review.logic)) {
            img = again;
            review = second;
          }
        }
        hero = { data: img.data, mime: img.mime };
        heroNote = { model: img.model, review };
      } catch (e) {
        // No painted picture: the poster is words on the brand colour, never a stock photo.
        heroNote = { error: msg(e) };
      }
    }
    if (!hero) layout = "type";
    const shown: Layout = hero ? layout : "type";
    const base = normalizePost({ ...brief, layout, accent }, { hasHero: !!hero, brand: { name: b.name, website: b.websiteUrl, phone: brand?.phone ?? "" }, look: pickLook(shown, recent, Math.random, tonesFor(shown, need)) });
    const { jpeg, spec } = await renderPoster(base, hero, logo);
    const imageUrl = await upload(`plan/${b.id}/${post.id}.jpg`, jpeg, "image/jpeg");
    const heroUrl = hero ? await upload(`plan/${b.id}/${post.id}-hero.${extOf(hero.mime)}`, hero.data, hero.mime) : null;
    await db
      .update(schema.planPosts)
      .set({ imageUrl, heroUrl, design: { spec, brief, hero: heroNote }, visualStatus: "done", visualError: null, updatedAt: new Date() })
      .where(eq(schema.planPosts.id, post.id));
    await dropBlobs([post.imageUrl, post.heroUrl]);
    return { imageUrl };
  } catch (e) {
    await db.update(schema.planPosts).set({ visualStatus: "failed", visualError: msg(e), updatedAt: new Date() }).where(eq(schema.planPosts.id, post.id));
    throw e;
  }
}

/**
 * A Reel in two steps (each fits in one server call): first the script, the scene pictures and
 * the voice; then the video itself. Between the steps the post waits as "pending".
 */
async function designReel(post: PlanPost) {
  try {
    const b = await loadBusiness(post.businessId);
    const design = (post.design ?? {}) as { video?: ReelAssets & { rendered?: boolean } };
    if (!design.video?.scenes?.length) {
      const video = await buildReelAssets({
        postId: post.id,
        bizId: b.id,
        brandName: b.name,
        industry: b.brand?.industry ?? "",
        style: [b.brand?.style, b.brand?.avoid && `Avoid: ${b.brand.avoid}`].filter(Boolean).join(" "),
        caption: post.caption,
        language: b.language,
        upload,
      });
      await db
        .update(schema.planPosts)
        .set({ design: { ...design, video }, visualStatus: "pending", updatedAt: new Date() })
        .where(eq(schema.planPosts.id, post.id));
      return { stage: "assets" };
    }
    const logo = await logoFor(b);
    const r = await renderReel({
      postId: post.id,
      bizId: b.id,
      assets: design.video,
      brand: {
        name: b.name,
        accent: b.brand?.accent ?? "#2f6fed",
        website: b.websiteUrl,
        phone: b.brand?.phone ?? "",
        logo: logo ? { src: `data:${logo.info.kind === "svg" ? "image/svg+xml" : logo.info.kind === "png" ? "image/png" : "image/jpeg"};base64,${logo.data.toString("base64")}`, w: Math.round(logo.info.aspect * 100), h: 100 } : null,
      },
      upload,
    });
    await db
      .update(schema.planPosts)
      .set({ videoUrl: r.videoUrl, imageUrl: r.coverUrl, design: { ...design, video: { ...design.video, rendered: true, seconds: r.seconds, bytes: r.bytes } }, visualStatus: "done", visualError: null, updatedAt: new Date() })
      .where(eq(schema.planPosts.id, post.id));
    await dropBlobs([post.videoUrl, post.imageUrl]);
    return { videoUrl: r.videoUrl };
  } catch (e) {
    await db.update(schema.planPosts).set({ visualStatus: "failed", visualError: msg(e), updatedAt: new Date() }).where(eq(schema.planPosts.id, post.id));
    throw e;
  }
}

/** Draws the visual again with new words (same picture, same look): for edits by the owner. */
export async function redrawPostVisual(postId: string, words: { headline?: string; sub?: string; cta?: string }) {
  const [post] = await db.select().from(schema.planPosts).where(eq(schema.planPosts.id, postId));
  const spec = (post?.design as { spec?: PosterSpec } | null)?.spec;
  if (!post || !spec) throw new Error("Визията още не е готова.");
  let hero: HeroImage | null = null;
  if (post.heroUrl) {
    const r = await fetch(post.heroUrl);
    if (r.ok) hero = { data: Buffer.from(await r.arrayBuffer()), mime: r.headers.get("content-type") ?? "image/png" };
  }
  const next: PosterSpec = {
    ...spec,
    headline: words.headline?.trim() ? words.headline.trim().slice(0, 80) : spec.headline,
    sub: words.sub !== undefined ? words.sub.trim().slice(0, 120) : spec.sub,
    cta: words.cta !== undefined ? words.cta.trim().slice(0, 24) : spec.cta,
  };
  const b = await loadBusiness(post.businessId);
  const { jpeg, spec: drawn } = await renderPoster(next, hero, await logoFor(b));
  const imageUrl = await upload(`plan/${b.id}/${post.id}.jpg`, jpeg, "image/jpeg");
  await db
    .update(schema.planPosts)
    .set({ imageUrl, design: { ...(post.design ?? {}), spec: drawn }, updatedAt: new Date() })
    .where(eq(schema.planPosts.id, post.id));
  await dropBlobs([post.imageUrl]);
  return imageUrl;
}

/** The next post whose visual is missing (or stuck, or failed fewer than three times). */
export async function nextVisualToDesign(bizId?: string) {
  const horizon = new Date(Date.now() + VISUALS_AHEAD_DAYS * 86400_000);
  const missing = and(
    inArray(schema.planPosts.status, ["draft", "approved"]),
    lt(schema.planPosts.scheduledAt, horizon),
    or(
      eq(schema.planPosts.visualStatus, "pending"),
      and(eq(schema.planPosts.visualStatus, "failed"), lt(schema.planPosts.visualAttempts, 4)),
      and(eq(schema.planPosts.visualStatus, "running"), lt(schema.planPosts.visualStartedAt, new Date(Date.now() - 8 * 60_000))),
    ),
  );
  const ids = bizId ? [bizId] : (await db.selectDistinct({ id: schema.planPosts.businessId }).from(schema.planPosts).where(missing)).map((r) => r.id);
  // Businesses with a trial or a subscription, each up to its end.
  const open = [...(await accessMap(ids))].filter(([, a]) => a.allowed);
  if (!open.length) return null;
  const free = open.filter(([, a]) => !a.visualsUntil).map(([id]) => id);
  const [p] = await db
    .select({ id: schema.planPosts.id })
    .from(schema.planPosts)
    .where(
      and(
        missing,
        or(
          free.length ? inArray(schema.planPosts.businessId, free) : undefined,
          ...open.filter(([, a]) => a.visualsUntil).map(([id, a]) => and(eq(schema.planPosts.businessId, id), lt(schema.planPosts.scheduledAt, a.visualsUntil!))),
        ),
      ),
    )
    .orderBy(asc(schema.planPosts.scheduledAt))
    .limit(1);
  return p?.id ?? null;
}

// ------------------------------------------------------------------ approving
/** The dates already used by posts that are still to come. */
async function takenDates(bizId: string, except: string[] = []) {
  const rows = await db
    .select({ id: schema.planPosts.id, at: schema.planPosts.scheduledAt })
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.businessId, bizId), ne(schema.planPosts.status, "skipped"), gte(schema.planPosts.scheduledAt, new Date(Date.now() - 86400_000))));
  return rows.filter((r) => !except.includes(r.id)).map((r) => r.at);
}

/**
 * Approves one post. A post whose date has passed gets the next free day; one that failed goes out
 * again on the next run. Returns when it will be published.
 */
export async function approvePost(post: PlanPost): Promise<Date | null> {
  const b = await loadBusiness(post.businessId);
  const now = new Date();
  let at = post.scheduledAt;
  if (at <= now) at = post.status === "failed" ? now : (freeDays(b, now, await takenDates(b.id, [post.id]), 1)[0] ?? at);
  const [done] = await db
    .update(schema.planPosts)
    .set({ status: "approved", scheduledAt: at, error: null, updatedAt: now })
    .where(and(eq(schema.planPosts.id, post.id), inArray(schema.planPosts.status, ["draft", "approved", "skipped", "failed"])))
    .returning({ at: schema.planPosts.scheduledAt });
  if (!done) return null;
  if (!b.planActive) await db.update(schema.businesses).set({ planActive: true }).where(eq(schema.businesses.id, b.id));
  return done.at;
}

/** Approves every waiting post. Those with a passed date move to the next free days, one a day. */
export async function approvePlan(bizId: string) {
  const b = await loadBusiness(bizId);
  const now = new Date();
  const passed = await db
    .select({ id: schema.planPosts.id })
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.businessId, b.id), eq(schema.planPosts.status, "draft"), lte(schema.planPosts.scheduledAt, now), gte(schema.planPosts.scheduledAt, planSince(now))))
    .orderBy(asc(schema.planPosts.scheduledAt));
  const days = freeDays(b, now, await takenDates(b.id, passed.map((p) => p.id)), passed.length);
  for (const [i, p] of passed.entries()) {
    if (!days[i]) break;
    await db
      .update(schema.planPosts)
      .set({ status: "approved", scheduledAt: days[i], updatedAt: now })
      .where(and(eq(schema.planPosts.id, p.id), eq(schema.planPosts.status, "draft")));
  }
  await db
    .update(schema.planPosts)
    .set({ status: "approved", updatedAt: now })
    .where(and(eq(schema.planPosts.businessId, b.id), eq(schema.planPosts.status, "draft"), gt(schema.planPosts.scheduledAt, now)));
  await db.update(schema.businesses).set({ planActive: true }).where(eq(schema.businesses.id, b.id));
  return { moved: Math.min(passed.length, days.length) };
}

// ------------------------------------------------------------------ publishing
/** Where a business's plan is published: the chosen connections, else every enabled Page and Instagram account. */
export async function planTargets(b: Business): Promise<Connection[]> {
  const conns = await db
    .select()
    .from(schema.connections)
    .where(and(eq(schema.connections.businessId, b.id), inArray(schema.connections.kind, PLAN_KINDS), eq(schema.connections.enabled, true)));
  const chosen = (b.planNetworks ?? []).filter((id) => conns.some((c) => c.id === id));
  return chosen.length ? conns.filter((c) => chosen.includes(c.id)) : conns.filter((c) => DEFAULT_KINDS.includes(c.kind));
}

export async function publishPlanPost(postId: string) {
  // Claim it: only an approved post with a finished visual, never twice.
  const [post] = await db
    .update(schema.planPosts)
    .set({ status: "publishing", updatedAt: new Date() })
    .where(and(eq(schema.planPosts.id, postId), eq(schema.planPosts.status, "approved"), eq(schema.planPosts.visualStatus, "done"), isNotNull(schema.planPosts.imageUrl)))
    .returning();
  if (!post) return null;
  const b = await loadBusiness(post.businessId);
  const targets = await planTargets(b);
  if (post.format === "video" && post.videoUrl) return startPlanReel(post, targets);
  const imageTargets = targets.filter((c) => !VIDEO_ONLY_KINDS.includes(c.kind));
  const results: Record<string, PlanResult> = { ...(post.results ?? {}) };
  for (const conn of imageTargets) {
    if (results[conn.id]?.status === "published") continue;
    const at = new Date().toISOString();
    try {
      const token = decrypt(conn.accessTokenEnc);
      const image = post.imageUrl!;
      const r =
        conn.kind === "facebook_page"
          ? await publishFacebookPhoto(conn.externalId, token, image, post.caption)
          : await publishInstagramImage(conn.externalId, token, image, post.caption);
      results[conn.id] = { status: "published", kind: conn.kind, name: conn.name, id: r.id, url: r.url, at };
      if (conn.lastError) await db.update(schema.connections).set({ lastError: null }).where(eq(schema.connections.id, conn.id));
    } catch (e) {
      results[conn.id] = { status: "failed", kind: conn.kind, name: conn.name, error: msg(e).slice(0, 400), at };
      await db.update(schema.connections).set({ lastError: msg(e).slice(0, 400) }).where(eq(schema.connections.id, conn.id));
    }
  }
  const ok = Object.values(results).some((r) => r.status === "published");
  const failed = Object.values(results).filter((r) => r.status === "failed");
  await db
    .update(schema.planPosts)
    .set({
      status: ok ? "published" : "failed",
      results,
      error: !imageTargets.length ? (targets.length ? "YouTube приема само видеата от плана." : "Няма свързан канал за плана.") : failed.length ? failed.map((f) => `${f.name}: ${f.error}`).join(" · ").slice(0, 600) : null,
      publishedAt: ok ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(schema.planPosts.id, post.id));
  return { ok, results };
}

// ------------------------------------------------------------------ Reels
// The Reel publishers (Facebook Reels, Instagram Reels, YouTube Shorts) were written for content
// items; a plan post is given to them in the same shape.
function reelItem(post: PlanPost, bytes: number): ContentItem {
  return {
    id: post.id,
    folderId: post.id,
    businessId: post.businessId,
    title: post.topic || "Reel",
    fileUrl: post.videoUrl ?? "",
    filePath: "",
    mimeType: "video/mp4",
    sizeBytes: bytes,
    caption: post.caption,
    scheduleMode: "per_day",
    perDay: 1,
    intervalHours: 24,
    windowStart: 9,
    windowEnd: 22,
    active: false,
    nextRunAt: null,
    lastRunAt: null,
    createdAt: post.createdAt,
  };
}
type ReelResult = PlanResult & { processing?: boolean; meta?: Record<string, unknown> };
const reelChannels: Record<string, typeof facebookPage> = { facebook_page: facebookPage, instagram, youtube };

async function startPlanReel(post: PlanPost, targets: Connection[]) {
  const bytes = Number(((post.design ?? {}) as { video?: { bytes?: number } }).video?.bytes ?? 15_000_000);
  const results: Record<string, ReelResult> = { ...((post.results ?? {}) as Record<string, ReelResult>) };
  for (const conn of targets) {
    if (results[conn.id]?.status === "published" || results[conn.id]?.processing) continue;
    const at = new Date().toISOString();
    try {
      const token = await tokenFor(conn);
      const ch = reelChannels[conn.kind];
      if (!ch) continue;
      // A vertical video under three minutes with #Shorts becomes a YouTube Short.
      const caption = conn.kind === "youtube" && !/#shorts/i.test(post.caption) ? `${post.caption}\n\n#Shorts` : post.caption;
      const r = await ch.publish({ conn, token }, reelItem(post, bytes), caption);
      results[conn.id] =
        r.status === "published"
          ? { status: "published", kind: conn.kind, name: conn.name, id: r.externalId, url: r.externalUrl, at }
          : { status: "published", processing: true, kind: conn.kind, name: conn.name, id: r.externalId, meta: r.meta ?? {}, at };
    } catch (e) {
      results[conn.id] = { status: "failed", kind: conn.kind, name: conn.name, error: msg(e).slice(0, 400), at };
    }
  }
  return finishPlanReel(post, results, targets.length);
}

async function finishPlanReel(post: PlanPost, results: Record<string, ReelResult>, targetCount: number) {
  const list = Object.values(results);
  const waiting = list.some((r) => r.processing);
  const ok = list.some((r) => r.status === "published" && !r.processing);
  const failed = list.filter((r) => r.status === "failed");
  await db
    .update(schema.planPosts)
    .set({
      status: waiting ? "publishing" : ok ? "published" : "failed",
      results,
      error: !targetCount ? "Няма свързан канал за плана." : failed.length ? failed.map((f) => `${f.name}: ${f.error}`).join(" · ").slice(0, 600) : null,
      publishedAt: !waiting && ok ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(schema.planPosts.id, post.id));
  return { ok, results };
}

/** Finishes Reels that Facebook or Instagram were still processing. */
export async function continuePlanReels(limit = 10) {
  const rows = await db
    .select()
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.status, "publishing"), eq(schema.planPosts.format, "video")))
    .orderBy(asc(schema.planPosts.updatedAt))
    .limit(limit);
  let done = 0;
  for (const post of rows) {
    const results = { ...((post.results ?? {}) as Record<string, ReelResult>) };
    const conns = await db.select().from(schema.connections).where(inArray(schema.connections.id, Object.keys(results)));
    for (const [id, r] of Object.entries(results)) {
      if (!r.processing) continue;
      const conn = conns.find((c) => c.id === id);
      const ch = conn ? reelChannels[conn.kind] : undefined;
      if (!conn || !ch?.continue) {
        results[id] = { ...r, processing: false, status: "failed", error: "Каналът вече не е свързан." };
        continue;
      }
      try {
        const pub = { meta: r.meta ?? {}, caption: post.caption, externalId: r.id ?? null } as unknown as Publication;
        const res = await ch.continue({ conn, token: decrypt(conn.accessTokenEnc) }, pub);
        if (res) results[id] = { status: "published", kind: r.kind, name: r.name, id: res.externalId ?? r.id, url: res.externalUrl, at: new Date().toISOString() };
        else if (Date.now() - new Date(r.at).getTime() > 2 * 3600_000) results[id] = { ...r, processing: false, status: "failed", error: "Видеото не се обработи за 2 часа." };
      } catch (e) {
        results[id] = { ...r, processing: false, status: "failed", error: msg(e).slice(0, 400) };
      }
    }
    await finishPlanReel(post, results, Object.keys(results).length);
    done++;
  }
  return done;
}

/**
 * Publishes approved posts whose time has come, at most one per business in a run. A finished post
 * that is over 6 hours late (the service was down, the date was already in the past) moves to the
 * next free day, so several never go out together. One that waited that long for a channel or a
 * visual is skipped. Paused businesses, and those without a trial or a subscription, are left as they are.
 */
export async function publishDuePlanPosts(now = new Date(), limit = 10) {
  const late = new Date(now.getTime() - 6 * 3600_000);
  const isDue = and(eq(schema.planPosts.status, "approved"), lte(schema.planPosts.scheduledAt, now));
  const waiting = (await db.selectDistinct({ id: schema.planPosts.businessId }).from(schema.planPosts).where(isDue)).map((r) => r.id);
  const may = [...(await accessMap(waiting, now))].filter(([, a]) => a.allowed).map(([id]) => id);
  if (!may.length) return 0;
  // A paused plan holds its approved posts.
  const open = (await db.select({ id: schema.businesses.id }).from(schema.businesses).where(and(inArray(schema.businesses.id, may), eq(schema.businesses.planActive, true)))).map((r) => r.id);
  if (!open.length) return 0;
  const due = await db
    .select()
    .from(schema.planPosts)
    .where(and(isDue, inArray(schema.planPosts.businessId, open)))
    .orderBy(asc(schema.planPosts.scheduledAt))
    .limit(limit * 3);
  let published = 0;
  const cache = new Map<string, { b: Business; targets: number }>();
  const sent = new Set<string>();
  for (const p of due) {
    if (published >= limit) break;
    if (!cache.has(p.businessId)) {
      const b = await loadBusiness(p.businessId);
      cache.set(p.businessId, { b, targets: (await planTargets(b)).length });
    }
    const { b, targets } = cache.get(p.businessId)!;
    const isLate = p.scheduledAt < late;
    const ready = p.visualStatus === "done" && !!p.imageUrl && targets > 0;
    if (!ready) {
      if (isLate) {
        const why = targets === 0 ? "Пропусната: нямаше свързана Facebook страница или Instagram профил." : "Пропусната: визията не стана готова навреме.";
        await db.update(schema.planPosts).set({ status: "skipped", error: why, updatedAt: new Date() }).where(and(eq(schema.planPosts.id, p.id), eq(schema.planPosts.status, "approved")));
      }
      continue;
    }
    if (isLate) {
      const [day] = freeDays(b, now, await takenDates(b.id, [p.id]), 1);
      if (day) await db.update(schema.planPosts).set({ scheduledAt: day, updatedAt: new Date() }).where(and(eq(schema.planPosts.id, p.id), eq(schema.planPosts.status, "approved")));
      continue;
    }
    if (sent.has(b.id)) continue;
    const r = await publishPlanPost(p.id).catch(() => null);
    if (r) {
      published++;
      sent.add(b.id);
    }
  }
  return published;
}

// ------------------------------------------------------------------ results
/** Asks the networks how the published posts are doing (likes, comments, views). */
export async function refreshPlanStats(limit = 25, budgetMs = 45_000) {
  const started = Date.now();
  const rows = await db
    .select()
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.status, "published"), gte(schema.planPosts.publishedAt, new Date(Date.now() - 60 * 86400_000))))
    .orderBy(desc(schema.planPosts.publishedAt))
    .limit(600);
  const due = rows
    .map((p) => {
      const live = Object.entries(p.results ?? {}).filter(([, r]) => r.status === "published" && r.id);
      return { p, live, last: live.map(([, r]) => r.statsAt ?? "").sort()[0] };
    })
    .filter((x) => x.live.length && statsDue(x.p.publishedAt!, x.last || undefined))
    // Never counted first, then the ones counted longest ago.
    .sort((a, b) => (a.last ?? "").localeCompare(b.last ?? ""))
    .slice(0, limit);
  let updated = 0;
  for (const { p, live } of due) {
    if (Date.now() - started > budgetMs) break;
    const conns = await db.select().from(schema.connections).where(inArray(schema.connections.id, live.map(([id]) => id)));
    const results = { ...p.results };
    for (const [id, r] of live) {
      const conn = conns.find((c) => c.id === id);
      const statsAt = new Date().toISOString();
      if (!conn) {
        results[id] = { ...r, statsAt };
        continue;
      }
      try {
        const token = await tokenFor(conn);
        const pub = { externalId: r.id, meta: {}, caption: p.caption } as unknown as Publication;
        const s: Stats =
          conn.kind === "facebook_page" && p.format !== "video"
            ? await facebookPostStats(r.id!, token)
            : ((await reelChannels[conn.kind]?.stats?.({ conn, token }, pub)) ?? {});
        // A number the network did not give this time stays as it was.
        results[id] = { ...r, likes: s.likes ?? r.likes, comments: s.comments ?? r.comments, views: s.views ?? r.views, statsAt };
        updated++;
      } catch {
        results[id] = { ...r, statsAt };
      }
    }
    await db.update(schema.planPosts).set({ results }).where(eq(schema.planPosts.id, p.id));
  }
  return updated;
}

/** What the business's published posts teach: the strongest ones, and the weakest when there are enough. */
export async function planLessons(bizId: string) {
  const rows = await db
    .select({ id: schema.planPosts.id, topic: schema.planPosts.topic, pillar: schema.planPosts.pillar, format: schema.planPosts.format, caption: schema.planPosts.caption, results: schema.planPosts.results })
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.businessId, bizId), eq(schema.planPosts.status, "published"), lt(schema.planPosts.publishedAt, new Date(Date.now() - 2 * 86400_000))))
    .orderBy(desc(schema.planPosts.publishedAt))
    .limit(40);
  return lessons(rows.map((r) => ({ ...r, numbers: postNumbers(r.results) })));
}
type Lesson = Awaited<ReturnType<typeof planLessons>>["best"][number];
const lessonLine = (p: Lesson) =>
  `[${[p.pillar, p.format === "video" ? "видео" : "визия"].filter(Boolean).join(", ")}; ${p.numbers.likes} харесвания, ${p.numbers.comments} коментара${p.numbers.views ? `, ${p.numbers.views} гледания` : ""}] ${p.topic}: ${p.caption}`;

/** Writes one more post in the spirit of a strong one and puts it on the next free day, for approval. */
export async function moreLikeThis(post: PlanPost) {
  const b = await loadBusiness(post.businessId);
  if (!b.analysis || !b.brand) throw new Error("Първо AI трябва да научи бизнеса.");
  const { limits } = await requireAccess(b.id);
  const taken = await takenDates(b.id);
  const month = Date.now() + 30 * 86400_000;
  if (taken.filter((t) => t.getTime() > Date.now() && t.getTime() < month).length >= limits.ahead) throw new Error("Месецът ви е пълен според плана. Пробвайте пак след няколко дни или минете на „Всеки ден“.");
  const [at] = freeDays(b, new Date(Date.now() + 12 * 3600_000), taken, 1);
  if (!at) throw new Error("Няма свободна дата в плана.");
  const recent = await db
    .select({ caption: schema.planPosts.caption })
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.businessId, b.id), ne(schema.planPosts.status, "skipped"), ne(schema.planPosts.id, post.id)))
    .orderBy(desc(schema.planPosts.scheduledAt))
    .limit(12);
  const w = await writeSimilarPost({
    name: b.name,
    website: b.websiteUrl,
    language: b.language,
    timezone: b.timezone,
    analysis: b.analysis,
    brand: b.brand,
    at,
    like: post.caption,
    recent: recent.map((r) => r.caption),
  });
  const [made] = await db
    .insert(schema.planPosts)
    .values({ businessId: b.id, scheduledAt: at, format: post.format, status: "draft", topic: w.topic, pillar: w.pillar || post.pillar, caption: w.caption, imageIdea: w.imageIdea })
    .returning({ id: schema.planPosts.id });
  return { id: made.id, at };
}

/** Writes the next month for active plans whose last post is less than a week away. */
export async function extendPlans(limit = 1) {
  const soon = new Date(Date.now() + EXTEND_WITHIN_DAYS * 86400_000);
  const active = await db
    .select({ id: schema.businesses.id })
    .from(schema.businesses)
    .where(and(eq(schema.businesses.planActive, true), isNotNull(schema.businesses.brand)));
  if (!active.length) return 0;
  // When each plan ends: its last post that was not taken out.
  const ends = await db
    .select({ biz: schema.planPosts.businessId, last: sql<Date | null>`max(${schema.planPosts.scheduledAt})` })
    .from(schema.planPosts)
    .where(and(inArray(schema.planPosts.businessId, active.map((a) => a.id)), ne(schema.planPosts.status, "skipped")))
    .groupBy(schema.planPosts.businessId);
  const ending = active.filter((a) => {
    const last = ends.find((e) => e.biz === a.id)?.last;
    // Only a plan that has posts and ends within a week gets its next month.
    return !!last && new Date(last) <= soon;
  });
  const access = await accessMap(ending.map((a) => a.id));
  let made = 0;
  for (const a of ending) {
    if (made >= limit) break;
    const may = access.get(a.id);
    // No next month for one that is over, or that ends before the next month would begin.
    if (!may?.allowed || (may.visualsUntil && may.visualsUntil <= soon)) continue;
    try {
      if (await createMonthlyPlan(a.id, { onlyIfEndsBefore: soon })) made++;
    } catch {}
  }
  return made;
}

/** A plan gets its next month when it has less than this many days left. */
const EXTEND_WITHIN_DAYS = 7;
/** Visuals are made for posts up to this many days ahead (later ones when their time comes nearer). */
export const VISUALS_AHEAD_DAYS = 35;

/** Designs missing visuals while there is time left (one visual can take up to ~100 s). */
export async function fillVisuals(started: number, budgetMs: number) {
  let designed = 0;
  while (Date.now() - started < budgetMs - 110_000) {
    const id = await nextVisualToDesign();
    if (!id) break;
    try {
      if (await designPostVisual(id)) designed++;
    } catch {}
  }
  return designed;
}

export type { PlanPost };
export { planSlots };
