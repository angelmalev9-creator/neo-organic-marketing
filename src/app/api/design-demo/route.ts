import { renderPoster, type HeroImage } from "@/lib/design/render";
import { heroAspect, heroPrompt, keepStated, normalizePost, pickLook, POST_LOOKS, isLayout, type Layout } from "@/lib/design/style";
import { geminiImage } from "@/lib/gemini";
import { posterBrief, reviewHero } from "@/lib/plan-ai";
import { guessPalette, scanSite } from "@/lib/site-scan";
import { findLogo, logoFromUpload } from "@/lib/design/logo";
import { del, list, put } from "@vercel/blob";
import { reelCoverJpeg } from "@/lib/video/cover";
import { refreshPictures, resolvePageChoice } from "@/lib/page-choice";
import { and, asc, count, eq, gt, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { accessFor, checkoutUrl, ensureSetup, isTeam, portalUrl, syncSubscription } from "@/lib/billing";
import { PLANS } from "@/lib/plans";
import { billingMode, stripe } from "@/lib/stripe";
import { extendPlans, nextVisualToDesign } from "@/lib/plan";
import { buildReelAssets, renderReel, type ReelAssets } from "@/lib/video/reel";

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

/**
 * The whole life of a subscription in Stripe's test mode, on a made-up account that is removed at
 * the end: payment page, a paid plan, the bigger plan, cancelling at the end of the month, the end.
 */
async function billingCycle() {
  const mode = await billingMode();
  if (mode !== "test") return Response.json({ mode, error: "only with a test key" }, { status: 409 });
  const steps: Record<string, unknown> = {};
  const setup = await ensureSetup();
  steps.setup = { prices: setup.prices, portal: setup.portalId, webhook: setup.webhookId || "(only on the real site)" };
  const tag = `billing-test-${Date.now()}`;
  const [user] = await db.insert(schema.users).values({ email: `${tag}@example.com`, name: "Тест", passwordHash: "-" }).returning();
  let customer = "";
  const team = process.env.BILLING_TEAM;
  try {
    process.env.BILLING_TEAM = `${team ?? ""},${user.email}`;
    const [biz] = await db.insert(schema.businesses).values({ userId: user.id, name: "Тестов бизнес", websiteUrl: "https://example.com" }).returning();
    const look = async () => {
      const a = await accessFor(biz.id);
      return { state: a.state, plan: a.plan, ends: a.sub?.cancelAt ?? null, next: a.sub?.periodEnd ?? null };
    };
    steps.checkoutBasic = (await checkoutUrl(user, biz, "basic")).slice(0, 48);
    steps.checkoutDaily = (await checkoutUrl(user, biz, "daily")).slice(0, 48);
    const c = await stripe<{ id: string }>("POST", "customers", { email: user.email, name: "NEO Social Pro test", payment_method: "pm_card_visa", invoice_settings: { default_payment_method: "pm_card_visa" } });
    customer = c.id;
    const meta = { app: "neo-social-pro", business_id: biz.id, user_id: user.id, plan: "basic" };
    const sub = await stripe<{ id: string; status: string; items: { data: { id: string }[] } }>("POST", "subscriptions", { customer, items: [{ price: setup.prices.basic }], metadata: meta, description: biz.name });
    await syncSubscription(sub.id);
    steps.paid = await look();
    const inv = await stripe<{ data: { amount_paid: number; currency: string; status: string }[] }>("GET", "invoices", { customer, limit: 3 });
    steps.invoice = inv.data.map((i) => `${i.amount_paid} ${i.currency} ${i.status}`);
    steps.portal = (await portalUrl(user, biz)).slice(0, 40);
    await stripe("POST", `subscriptions/${sub.id}`, { items: [{ id: sub.items.data[0].id, price: setup.prices.daily }], proration_behavior: "always_invoice" });
    await syncSubscription(sub.id);
    steps.bigger = await look();
    await stripe("POST", `subscriptions/${sub.id}`, { cancel_at_period_end: true });
    await syncSubscription(sub.id);
    steps.cancelled = await look();
    await stripe("DELETE", `subscriptions/${sub.id}`);
    await syncSubscription(sub.id);
    steps.ended = await look();
    steps.amounts = [PLANS.basic.cents, PLANS.daily.cents];
    return Response.json({ ok: true, steps });
  } catch (e) {
    return Response.json({ ok: false, steps, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  } finally {
    process.env.BILLING_TEAM = team;
    await db.delete(schema.users).where(eq(schema.users.id, user.id));
    if (customer) await stripe("DELETE", `customers/${customer}`).catch(() => {});
  }
}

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
  if (q.get("billing") === "cycle") return billingCycle();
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
