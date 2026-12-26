import { renderPoster, type HeroImage } from "@/lib/design/render";
import { heroAspect, heroPrompt, keepStated, normalizePost, pickLook, POST_LOOKS, isLayout, type Layout } from "@/lib/design/style";
import { geminiImage, geminiSpeech } from "@/lib/gemini";
import { posterBrief, reviewHero } from "@/lib/plan-ai";
import { guessPalette, scanSite } from "@/lib/site-scan";
import { findLogo, logoFromUpload } from "@/lib/design/logo";
import { del, list, put } from "@vercel/blob";
import { reelCoverJpeg } from "@/lib/video/cover";
import { refreshPictures, resolvePageChoice } from "@/lib/page-choice";
import { and, asc, count, eq, gt, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { accessFor, checkoutUrl, ensureSetup, isTeam, portalUrl, syncSubscription } from "@/lib/billing";
import type { Business, User } from "@/lib/db/schema";
import { accessAt } from "@/lib/plans";
import { billingMode, stripe } from "@/lib/stripe";
import { extendPlans, nextVisualToDesign } from "@/lib/plan";
import { buildReelAssets, renderReel, type ReelAssets } from "@/lib/video/reel";

const SAMPLES_HOST = "https://tkrbqlpy6dasvct2.public.blob.vercel-storage.com/";
const blobUpload = async (pathname: string, data: Buffer, contentType: string) => (await put(pathname, data, { access: "public", contentType, addRandomSuffix: true })).url;

/** Sample Reels for the landing page, in two calls: scenes and voice, then the video. */
async function videoDemo(q: URLSearchParams) {
  const slug = (q.get("save") ?? "reel").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "reel";
  if (q.get("video") === "1") {
    const assets = await buildReelAssets({ postId: slug, bizId: "samples", brandName: q.get("brand") ?? "", industry: q.get("industry") ?? "", style: q.get("style") ?? "", caption: q.get("caption") ?? "", language: "bg", upload: blobUpload });
    const url = await blobUpload(`samples/${slug}-assets.json`, Buffer.from(JSON.stringify(assets)), "application/json");
    return Response.json({ assets: url, lines: assets.scenes.map((s) => s.voice) });
  }
  const assets = (await (await fetch(q.get("assets") ?? "")).json()) as ReelAssets;
  const r = await renderReel({ postId: slug, bizId: "samples", assets, brand: { name: q.get("brand") ?? "", accent: q.get("accent") ?? "#2f6fed", website: q.get("web") ?? "", phone: q.get("phone") ?? "" }, upload: blobUpload });
  return Response.json(r);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A made-up owner with a business, on the team while `run` lasts, removed afterwards. */
async function withTestOwner(run: (t: { user: User; biz: Business; meta: Record<string, string>; look: (now?: Date) => Promise<unknown> }) => Promise<Record<string, unknown>>) {
  const mode = await billingMode();
  if (mode !== "test") return Response.json({ mode, error: "only with a test key" }, { status: 409 });
  const [user] = await db.insert(schema.users).values({ email: `billing-test-${Date.now()}@example.com`, name: "Тест", passwordHash: "-" }).returning();
  const team = process.env.BILLING_TEAM;
  const steps: Record<string, unknown> = {};
  try {
    process.env.BILLING_TEAM = `${team ?? ""},${user.email}`;
    const [biz] = await db.insert(schema.businesses).values({ userId: user.id, name: "Тестов бизнес", websiteUrl: "https://example.com" }).returning();
    // What a customer (not on the team, free days long over) would be allowed with this subscription.
    const look = async (now = new Date()) => {
      const { sub } = await accessFor(biz.id, now);
      const long = new Date(Date.now() - 60 * 86400_000);
      const a = accessAt({ mode: "live", team: false, registeredAt: long, billingSince: long, sub, now });
      return { stripe: sub?.status ?? null, state: a.state, allowed: a.allowed, plan: a.plan, perWeek: a.allowed ? a.limits.postsPerWeek : 0, periodEnd: sub?.periodEnd ?? null, cancelAt: sub?.cancelAt ?? null };
    };
    Object.assign(steps, await run({ user, biz, look, meta: { app: "neo-social-pro", business_id: biz.id, user_id: user.id, plan: "basic" } }));
    return Response.json(steps, { status: steps.error ? 500 : 200 });
  } finally {
    process.env.BILLING_TEAM = team;
    await db.delete(schema.users).where(eq(schema.users.id, user.id));
  }
}

const money = async (customer: string) => (await stripe<{ data: { id: string; amount_due: number; amount_paid: number; currency: string; status: string }[] }>("GET", "invoices", { customer, limit: 10 })).data;

/**
 * The life of a subscription in Stripe's test mode: payment pages, a paid plan, the bigger plan,
 * cancelling, the end, coming back. Changes are awaited from the webhook of the real site first.
 */
const billingCycle = (keep: boolean) =>
  withTestOwner(async ({ user, biz, meta, look }) => {
    const steps: Record<string, unknown> = {};
    let customer = "";
    try {
      const setup = await ensureSetup();
      steps.setup = { prices: setup.prices, portal: setup.portalId, webhook: setup.webhookId };
      // How long the real site's webhook took to store a change; without it the change is read directly.
      const arrives = async (id: string, ok: (s: typeof schema.subscriptions.$inferSelect) => boolean) => {
        const t = Date.now();
        while (Date.now() - t < 20_000) {
          const [row] = await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.id, id));
          if (row && ok(row)) return `webhook ${Date.now() - t} ms`;
          await wait(500);
        }
        await syncSubscription(id);
        return "NO WEBHOOK";
      };
      steps.checkoutBasic = await checkoutUrl(user, biz, "basic");
      steps.checkoutDaily = await checkoutUrl(user, biz, "daily");
      steps.checkoutInFreeDays = await checkoutUrl(user, biz, "basic", new Date(), new Date(Date.now() + 9 * 86400_000));
      customer = (await stripe<{ id: string }>("POST", "customers", { email: user.email, name: "NEO Social Pro test", payment_method: "pm_card_visa", invoice_settings: { default_payment_method: "pm_card_visa" } })).id;
      const sub = await stripe<{ id: string; items: { data: { id: string }[] } }>("POST", "subscriptions", { customer, items: [{ price: setup.prices.basic }], metadata: meta, description: biz.name });
      steps.paid = [await arrives(sub.id, (s) => s.status === "active"), await look()];
      steps.portal = await portalUrl(user, biz);
      await stripe("POST", `subscriptions/${sub.id}`, { items: [{ id: sub.items.data[0].id, price: setup.prices.daily }], proration_behavior: "always_invoice" });
      steps.bigger = [await arrives(sub.id, (s) => s.plan === "daily"), await look()];
      steps.invoices = (await money(customer)).map((i) => `${i.amount_paid} ${i.currency} ${i.status}`);
      await stripe("POST", `subscriptions/${sub.id}`, { cancel_at_period_end: true });
      steps.cancelled = [await arrives(sub.id, (s) => !!s.cancelAt), await look()];
      if (keep) return { ok: true, customer, steps };
      await stripe("DELETE", `subscriptions/${sub.id}`);
      steps.ended = [await arrives(sub.id, (s) => s.status === "canceled"), await look()];
      steps.comeBack = (await checkoutUrl(user, biz, "daily")).slice(0, 48);
      return { ok: true, steps };
    } catch (e) {
      return { ok: false, steps, error: e instanceof Error ? e.message : String(e) };
    } finally {
      if (customer && !keep) await stripe("DELETE", `customers/${customer}`).catch(() => {});
    }
  });

/** The same with Stripe's clock moved ahead: free days end, the first payment, a refused card, a card that works again. */
const billingClock = () =>
  withTestOwner(async ({ user, biz, meta, look }) => {
    const steps: Record<string, unknown> = {};
    let clock = "";
    try {
      const setup = await ensureSetup();
      let at = Math.floor(Date.now() / 1000);
      clock = (await stripe<{ id: string }>("POST", "test_helpers/test_clocks", { frozen_time: at, name: "NEO Social Pro" })).id;
      const moveTo = async (t: number) => {
        at = t;
        await stripe("POST", `test_helpers/test_clocks/${clock}/advance`, { frozen_time: t });
        for (let i = 0; i < 80; i++) {
          await wait(1500);
          if ((await stripe<{ status: string }>("GET", `test_helpers/test_clocks/${clock}`)).status === "ready") return;
        }
        throw new Error("the clock did not get there");
      };
      const c = await stripe<{ id: string }>("POST", "customers", { email: user.email, name: "NEO Social Pro test", test_clock: clock, payment_method: "pm_card_visa", invoice_settings: { default_payment_method: "pm_card_visa" } });
      const card = async (pm: string) => {
        const made = await stripe<{ id: string }>("POST", `payment_methods/${pm}/attach`, { customer: c.id });
        await stripe("POST", `customers/${c.id}`, { invoice_settings: { default_payment_method: made.id } });
      };
      const paid = async () => (await money(c.id)).map((i) => `${i.amount_paid}/${i.amount_due} ${i.currency} ${i.status}`);
      const freeEnds = at + 9 * 86400;
      const sub = await stripe<{ id: string }>("POST", "subscriptions", { customer: c.id, items: [{ price: setup.prices.basic }], trial_end: freeEnds, metadata: meta, description: biz.name });
      const read = async () => (await syncSubscription(sub.id))!;
      await read();
      steps.freeDays = [await look(new Date(at * 1000)), await paid()];
      await moveTo(freeEnds + 2 * 3600);
      let row = await read();
      steps.firstPayment = [await look(new Date(at * 1000)), await paid()];
      await card("pm_card_chargeCustomerFail");
      await moveTo(Math.floor(row.periodEnd!.getTime() / 1000) + 2 * 3600);
      row = await read();
      steps.refusedCard = [await look(new Date(at * 1000)), await paid()];
      steps.refusedCardAfter15Days = await look(new Date((at + 15 * 86400) * 1000));
      await card("pm_card_visa");
      const open = (await money(c.id)).find((i) => i.status === "open");
      if (open) await stripe("POST", `invoices/${open.id}/pay`);
      await read();
      steps.paidAgain = [await look(new Date(at * 1000)), await paid()];
      return { ok: true, steps };
    } catch (e) {
      return { ok: false, steps, error: e instanceof Error ? e.message : String(e) };
    } finally {
      // Takes its customer and subscription with it.
      if (clock) await stripe("DELETE", `test_helpers/test_clocks/${clock}`).catch(() => {});
    }
  });

async function demoLogo(url: string | null) {
  if (!url) return null;
  const r = await fetch(url).catch(() => null);
  if (!r?.ok) return null;
  const a = logoFromUpload(Buffer.from(await r.arrayBuffer()), r.headers.get("content-type") ?? "");
  return a ? { data: a.data, info: a.info } : null;
}

export const maxDuration = 300;

// Sample posters for checking the design engine on preview deployments. Off in production.
const SAMPLES: Record<Layout, Record<string, unknown>> = {
  promo: { kicker: "Само този месец", headline: "Свежа *закуска* всяка сутрин", sub: "Печем от 6:00 с масло и истинско брашно.", points: ["Без консерванти", "Доставка до офиса", "Поръчка до 9:00"], badge: { top: "до", value: "−20%", bottom: "отстъпка" }, cta: "Поръчай сега" },
  editorial: { kicker: "Ново меню", headline: "Вечеря с *изглед* към морето", sub: "Сезонни ястия от местни продукти, всяка вечер от 18:00.", cta: "Запази маса" },
  panel: { headline: "Зъбите ви в *сигурни* ръце", sub: "Преглед, почистване и план за лечение в едно посещение.", chips: [{ value: "15 мин", label: "на прегледа" }, { value: "4,9★", label: "в Google" }], tagline: "Усмивка без *страх*", cta: "Запази час" },
  spotlight: { script: "Петък", headline: "Бургер *Smash* с двойно чедър", sub: "Само до неделя", badge: { top: "само", value: "12,90 €", bottom: "" }, cta: "Поръчай" },
  type: { kicker: "Съвет", headline: "3 грешки, които *оскъпяват* ремонта", sub: "Какво да проверите, преди да изберете майстор.", chips: [{ value: "3", label: "проверки" }, { value: "10 г.", label: "опит" }], cta: "Прочети" },
};

/** The whole NEO visual pipeline for one sample post: site colours, art director, Gemini hero, check, poster. */
async function aiDemo(q: URLSearchParams) {
  const site = q.get("site") ?? "";
  const caption = q.get("caption") ?? "";
  const scan = site ? await scanSite(site).catch(() => null) : null;
  const accent = q.get("accent") || (scan ? guessPalette(scan).accent : "") || "#2f6fed";
  const brief = keepStated(await posterBrief({ brandName: q.get("brand") ?? scan?.title ?? "", industry: q.get("industry") ?? "", website: site, phone: scan?.phones[0] ?? "", post: { caption, imageIdea: q.get("idea") ?? "" } }), caption);
  const layout: Layout = isLayout(q.get("layout")) ? (q.get("layout") as Layout) : isLayout(brief.layout) ? brief.layout : "panel";
  let hero: HeroImage | null = null;
  let review: unknown = null;
  let heroError = "";
  if (layout !== "type") {
    try {
      const img = await geminiImage({ prompt: heroPrompt({ layout, hero: brief.hero ?? "", accent: accent || "", business: q.get("industry") ?? "" }), aspectRatio: heroAspect(layout) });
      review = await reviewHero({ caption }, brief.hero ?? "", img);
      hero = { data: img.data, mime: img.mime };
    } catch (e) {
      heroError = e instanceof Error ? e.message : String(e);
    }
  }
  const spec = normalizePost({ ...brief, layout, accent: accent || "#2f6fed" }, { hasHero: !!hero, brand: { name: q.get("brand") ?? "", website: q.get("web") ?? site, phone: q.get("phone") ?? scan?.phones[0] ?? "" }, look: pickLook(hero ? layout : "type") });
  const found = scan ? await findLogo(scan.logos).catch(() => null) : null;
  const logo = (await demoLogo(q.get("logo"))) ?? (found ? { data: found.data, info: found.info } : null);
  const { jpeg: jpg } = await renderPoster(spec, hero, logo);
  const debug = JSON.stringify({ accent, colours: scan?.colours.slice(0, 6), logos: scan?.logos.map((l) => l.url ?? "inline svg"), logo: logo?.info, brief, review, heroError }).replace(/[^\x20-\x7e]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  if (q.get("save")) {
    // Sample visuals for the landing page, kept in Blob storage.
    const slug = (q.get("save") ?? "sample").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "sample";
    const r = await put(`samples/${slug}.jpg`, jpg, { access: "public", contentType: "image/jpeg", addRandomSuffix: true });
    return Response.json({ url: r.url, layout: spec.layout, headline: spec.headline, heroError });
  }
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store", "X-Neo-Debug": debug.slice(0, 7000) } });
}

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV === "production") return new Response("Not found", { status: 404 });
  const q = new URL(request.url).searchParams;
  if (q.get("billing") === "cycle") return billingCycle(q.get("keep") === "1");
  if (q.get("billing") === "clock") return billingClock();
  if (q.get("billing") === "drop") {
    // Removes the customer a "keep" run left in Stripe's test mode.
    const id = q.get("customer") ?? "";
    if ((await billingMode()) !== "test" || !/^cus_[A-Za-z0-9]+$/.test(id)) return Response.json({ error: "no" }, { status: 400 });
    const c = await stripe<{ name?: string }>("GET", `customers/${id}`);
    if (c.name !== "NEO Social Pro test") return Response.json({ error: "not a test customer" }, { status: 400 });
    return Response.json(await stripe("DELETE", `customers/${id}`));
  }
  if (q.get("billing")) {
    // How a business stands with this deployment's key, and whether its owner is on the team.
    const [row] = await db.select({ email: schema.users.email }).from(schema.businesses).innerJoin(schema.users, eq(schema.users.id, schema.businesses.userId)).where(eq(schema.businesses.id, q.get("billing") ?? ""));
    return Response.json({ mode: await billingMode(), team: !!row && isTeam(row.email), access: await accessFor(q.get("billing") ?? ""), next: [await nextVisualToDesign(q.get("billing") ?? ""), await nextVisualToDesign()], extend: q.get("extend") ? await extendPlans(0) : null });
  }
  if (q.get("queue")) {
    // Which visuals of a business are still to be made, and where they stand (preview only).
    const rows = await db
      .select({ id: schema.planPosts.id, at: schema.planPosts.scheduledAt, format: schema.planPosts.format, status: schema.planPosts.status, visual: schema.planPosts.visualStatus, attempts: schema.planPosts.visualAttempts, started: schema.planPosts.visualStartedAt, error: schema.planPosts.visualError, updated: schema.planPosts.updatedAt, design: schema.planPosts.design })
      .from(schema.planPosts)
      .where(and(eq(schema.planPosts.businessId, q.get("queue") ?? ""), ne(schema.planPosts.visualStatus, "done")))
      .orderBy(asc(schema.planPosts.scheduledAt));
    const [biz] = await db.select({ planStatus: schema.businesses.planStatus, planError: schema.businesses.planError }).from(schema.businesses).where(eq(schema.businesses.id, q.get("queue") ?? ""));
    const [{ total }] = await db.select({ total: count() }).from(schema.planPosts).where(eq(schema.planPosts.businessId, q.get("queue") ?? ""));
    return Response.json({ now: new Date().toISOString(), total, biz, open: rows.map(({ design, ...r }) => ({ ...r, hasScenes: !!(design as { video?: { scenes?: unknown[] } } | null)?.video?.scenes?.length })) });
  }
  if (q.get("batches")) {
    // When a business's plan posts were made, in groups (preview only).
    const biz = q.get("batches") ?? "";
    const rows = await db
      .select({ made: sql<string>`date_trunc('minute', ${schema.planPosts.createdAt})`, n: count(), first: sql<string>`min(${schema.planPosts.scheduledAt})`, last: sql<string>`max(${schema.planPosts.scheduledAt})`, approved: sql<number>`sum(case when ${schema.planPosts.status} <> 'draft' then 1 else 0 end)` })
      .from(schema.planPosts)
      .where(eq(schema.planPosts.businessId, biz))
      .groupBy(sql`1`)
      .orderBy(sql`1`);
    return Response.json({ rows });
  }
  if (q.get("cleanup") && q.get("after") && q.get("confirm") === "yes") {
    // Takes out the draft posts a runaway plan extension made after a moment (preview only, by hand).
    const biz = q.get("cleanup") ?? "";
    const after = new Date(q.get("after") ?? "");
    if (Number.isNaN(after.getTime())) return Response.json({ error: "bad time" }, { status: 400 });
    const gone = await db
      .delete(schema.planPosts)
      .where(and(eq(schema.planPosts.businessId, biz), eq(schema.planPosts.status, "draft"), gt(schema.planPosts.createdAt, after)))
      .returning({ id: schema.planPosts.id, imageUrl: schema.planPosts.imageUrl, heroUrl: schema.planPosts.heroUrl, videoUrl: schema.planPosts.videoUrl });
    const files = gone.flatMap((g) => [g.imageUrl, g.heroUrl, g.videoUrl]).filter((u): u is string => !!u && u.includes("blob.vercel-storage.com"));
    if (files.length) await del(files).catch(() => {});
    return Response.json({ deleted: gone.length, files: files.length });
  }
  if (q.get("photo")) {
    // A photo for the brand's own posts, kept in Blob storage; `ref` is a photo made earlier, for the same person.
    const slug = (q.get("save") ?? "photo").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "photo";
    const ref = q.get("ref") ? await fetch(`${SAMPLES_HOST}${q.get("ref")}`) : null;
    try {
      const img = await geminiImage({ prompt: q.get("photo") ?? "", aspectRatio: q.get("ar") ?? "4:5", refs: ref?.ok ? [{ data: Buffer.from(await ref.arrayBuffer()), mime: ref.headers.get("content-type") ?? "image/png" }] : [] });
      const ext = img.mime.includes("png") ? "png" : "jpg";
      return Response.json({ url: await blobUpload(`samples/brand/${slug}.${ext}`, img.data, img.mime), bytes: img.data.length, mime: img.mime });
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  if (q.get("say")) {
    // Voice-over lines for the brand's own videos, separated by "|".
    try {
      const lines = (q.get("say") ?? "").split("|").map((t) => t.trim()).filter(Boolean).slice(0, 12);
      const out = await Promise.all(lines.map((t) => geminiSpeech(t, { voice: q.get("voice") ?? "Kore", style: q.get("style") ?? "" })));
      return Response.json({ lines: out.map((a, i) => ({ text: lines[i], seconds: a.seconds, rate: a.rate, data: a.pcm.toString("base64") })) });
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  if (q.get("raw")) {
    // One of the sample pictures as text, in parts.
    const buf = Buffer.from(await (await fetch(`${SAMPLES_HOST}${(q.get("raw") ?? "").replace(/^\/+/, "")}`)).arrayBuffer());
    const part = Number(q.get("part") ?? 0) || 0;
    const size = 2_400_000;
    return Response.json({ bytes: buf.length, parts: Math.ceil(buf.length / size), data: buf.subarray(part * size, (part + 1) * size).toString("base64") });
  }
  if (q.get("scan") === "1") {
    // Which image the logo finder takes from a site, and why.
    try {
      const scan = await scanSite(q.get("site") ?? "");
      const found = await findLogo(scan.logos);
      return Response.json({ ranks: scan.logoRanks, chosen: found ? { kind: found.info.kind, aspect: found.info.aspect, single: found.info.single } : null, chosenFrom: scan.logos.slice(0, 3) .map((l) => l.url ?? "inline svg") });
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  if (q.get("blobs")) {
    // Files kept in Blob storage under a prefix (preview only), e.g. a sample Reel's scenes.
    const r = await list({ prefix: q.get("blobs") ?? "", limit: 200 });
    return Response.json(r.blobs.map((b) => ({ url: b.url, at: b.uploadedAt })));
  }
  if (q.get("pages")) {
    // One Page per business (preview only): real Page pictures, then the Page that matches the business.
    const [b] = await db.select().from(schema.businesses).where(eq(schema.businesses.id, q.get("pages") ?? ""));
    if (!b) return Response.json({ error: "no business" }, { status: 404 });
    const pictures = await refreshPictures(b.id, q.get("force") === "1");
    const { chosen, needsChoice } = await resolvePageChoice(b);
    const conns = await db.select().from(schema.connections).where(eq(schema.connections.businessId, b.id));
    return Response.json({
      pictures,
      chosen: chosen?.name ?? null,
      needsChoice,
      enabled: conns.filter((c) => c.enabled).map((c) => `${c.kind}: ${c.name}`),
      withPicture: conns.filter((c) => typeof c.meta?.picture === "string").length,
    });
  }
  if (q.get("anim") === "1") {
    // A short moving preview of a sample Reel (animated WebP) for phones that do not autoplay
    // video, such as an iPhone in Low Power Mode (preview only).
    try {
      const { spawn } = await import("node:child_process");
      const { mkdtemp, readFile, writeFile, rm } = await import("node:fs/promises");
      const os = await import("node:os");
      const path = await import("node:path");
      const mod = (await import("ffmpeg-static")) as unknown as { default?: string | null } | string;
      const bin = typeof mod === "string" ? mod : mod.default;
      if (!bin) throw new Error("ffmpeg is not available");
      const dir = await mkdtemp(path.join(os.tmpdir(), "anim-"));
      try {
        const input = path.join(dir, "in.mp4");
        const output = path.join(dir, "out.webp");
        await writeFile(input, Buffer.from(await (await fetch(q.get("video") ?? "")).arrayBuffer()));
        const seconds = Math.min(10, Math.max(2, Number(q.get("seconds") ?? 6)));
        const width = Math.min(540, Math.max(240, Number(q.get("width") ?? 360)));
        const fps = Math.min(15, Math.max(6, Number(q.get("fps") ?? 12)));
        const run = (codec: string) =>
          new Promise<string>((resolve) => {
            const args = ["-hide_banner", "-loglevel", "error", "-y", "-ss", String(q.get("from") ?? "0.4"), "-t", String(seconds), "-i", input, "-an", "-vf", `fps=${fps},scale=${width}:-2:flags=lanczos`, "-c:v", codec, "-quality", String(q.get("quality") ?? "58"), "-compression_level", "4", "-loop", "0", output];
            const pr = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] });
            let err = "";
            pr.stderr.on("data", (d) => (err += String(d)));
            pr.on("close", (code) => resolve(code === 0 ? "" : err || `exit ${code}`));
          });
        let error = await run("libwebp_anim");
        if (error) error = await run("libwebp");
        if (error) return Response.json({ error }, { status: 500 });
        const webp = await readFile(output);
        const slug = (q.get("save") ?? "anim").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "anim";
        const r = await put(`samples/${slug}.webp`, webp, { access: "public", contentType: "image/webp", addRandomSuffix: true });
        return Response.json({ url: r.url, bytes: webp.length });
      } finally {
        await rm(dir, { recursive: true, force: true }).catch(() => {});
      }
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  if (q.get("cover") === "1") {
    // A Reel's cover from its first scene and headline (preview only): from the Reel's files,
    // or from a picture and a headline given by hand.
    try {
      const assets = q.get("assets") ? ((await (await fetch(q.get("assets") ?? "")).json()) as ReelAssets) : null;
      const sceneUrl = assets?.scenes[0]?.imageUrl ?? q.get("scene") ?? "";
      const scene = Buffer.from(await (await fetch(sceneUrl)).arrayBuffer());
      const jpg = await reelCoverJpeg({ scene, headline: q.get("headline") ?? assets?.script.headline ?? "", brand: q.get("brand") ?? "", accent: q.get("accent") ?? "#2f6fed" });
      if (q.get("save")) {
        const slug = (q.get("save") ?? "cover").replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "cover";
        const r = await put(`samples/${slug}.jpg`, jpg, { access: "public", contentType: "image/jpeg", addRandomSuffix: true });
        return Response.json({ url: r.url, headline: q.get("headline") ?? assets?.script.headline ?? "" });
      }
      return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" } });
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  if (q.get("video")) {
    try {
      return await videoDemo(q);
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  if (q.get("ai") === "1") {
    try {
      return await aiDemo(q);
    } catch (e) {
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  const layout: Layout = isLayout(q.get("layout")) ? (q.get("layout") as Layout) : "type";
  const L = POST_LOOKS[layout];
  const look = { scene: q.get("scene") ?? L.scene[0], tone: q.get("tone") ?? L.tone[0], flip: q.get("flip") === "1" };
  let hero: HeroImage | null = null;
  const heroUrl = q.get("hero");
  if (heroUrl && layout !== "type") {
    const r = await fetch(heroUrl);
    if (r.ok) hero = { data: Buffer.from(await r.arrayBuffer()), mime: r.headers.get("content-type") ?? "image/jpeg" };
  }
  const spec = normalizePost(
    { ...SAMPLES[layout], layout, accent: q.get("accent") ?? "#2F6FED" },
    { hasHero: !!hero, brand: { name: q.get("brand") ?? "Златно зърно", website: "https://zlatnozarno.bg", phone: q.get("phone") ?? "0888 123 456" }, look },
  );
  // A site's own logo (as the plan finds it), or one given by URL.
  const site = q.get("site");
  const found = !q.get("logo") && site ? await scanSite(site).then((sc) => findLogo(sc.logos)).catch(() => null) : null;
  const logo = (await demoLogo(q.get("logo"))) ?? (found ? { data: found.data, info: found.info } : null);
  const { jpeg: jpg, logo: placed } = await renderPoster(spec, hero, logo);
  if (q.get("why") === "1") return Response.json({ logo: logo?.info ?? null, placed, layout: spec.layout, tone: spec.look.tone });
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store", "X-Neo-Logo": JSON.stringify(placed) } });
}
