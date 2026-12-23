"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { BIZ_COOKIE, ownedBusiness } from "@/lib/business";
import { mayAddBusiness, requireAccess, TRIAL_BUSINESSES } from "@/lib/billing";
import { analyzeBusiness, captionForVideo, generatePosts } from "@/lib/ai";
import { computeNextRun } from "@/lib/schedule";
import { publishItemNow, refreshStats } from "@/lib/publisher";
import { PUBLISH_KINDS } from "@/lib/channel-labels";
import { choosePage, refreshPictures, resolvePageChoice } from "@/lib/page-choice";
import type { FormState } from "./auth";

function msg(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

// ---------- businesses ----------

const BizSchema = z.object({
  name: z.string().trim().min(1, "Въведете име на бизнеса."),
  websiteUrl: z.string().trim().url("Въведете пълен адрес, напр. https://example.bg"),
  language: z.string().trim().min(2).default("bg"),
  timezone: z.string().trim().default("Europe/Sofia"),
});

export async function createBusiness(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = BizSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await mayAddBusiness(user))) return { error: `Без абонамент можете да имате до ${TRIAL_BUSINESSES} бизнеса. Изберете план за някой от тях, за да добавите още.` };
  const [b] = await db.insert(schema.businesses).values({ ...parsed.data, userId: user.id }).returning();
  (await cookies()).set(BIZ_COOKIE, b.id, { path: "/", maxAge: 60 * 60 * 24 * 365 });
  // The plan page starts at once: AI learns the business and writes the month.
  redirect("/dashboard");
}

export async function selectBusiness(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("businessId"));
  await ownedBusiness(user.id, id);
  (await cookies()).set(BIZ_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/dashboard", "layout");
  if (form.get("to") === "plan") redirect("/dashboard");
}

export async function updateBusiness(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = String(form.get("businessId"));
  await ownedBusiness(user.id, id);
  const parsed = BizSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.update(schema.businesses).set(parsed.data).where(eq(schema.businesses.id, id));
  revalidatePath("/dashboard", "layout");
  return { ok: "Запазено." };
}

export async function runAnalysis(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  try {
    await requireAccess(b.id);
    await db.update(schema.businesses).set({ analysisStatus: "running", analysisError: null }).where(eq(schema.businesses.id, b.id));
    const analysis = await analyzeBusiness(b.websiteUrl, b.name, b.language);
    await db
      .update(schema.businesses)
      .set({ analysis, analysisStatus: "done", analyzedAt: new Date() })
      .where(eq(schema.businesses.id, b.id));
    revalidatePath("/dashboard", "layout");
    return { ok: "Анализът е готов." };
  } catch (e) {
    await db.update(schema.businesses).set({ analysisStatus: "failed", analysisError: msg(e) }).where(eq(schema.businesses.id, b.id));
    revalidatePath("/dashboard", "layout");
    return { error: msg(e) };
  }
}

export async function generatePostsAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  if (!b.analysis) return { error: "Първо пуснете анализа на сайта." };
  try {
    await requireAccess(b.id);
    const posts = await generatePosts(b.analysis, b.name, b.language, Number(form.get("count") ?? 8));
    if (posts.length) await db.insert(schema.generatedPosts).values(posts.map((p) => ({ ...p, businessId: b.id })));
    revalidatePath("/dashboard/business");
    return { ok: `Готови са ${posts.length} поста.` };
  } catch (e) {
    return { error: msg(e) };
  }
}

export async function deletePost(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("id"));
  const [p] = await db.select().from(schema.generatedPosts).where(eq(schema.generatedPosts.id, id));
  if (!p) return;
  await ownedBusiness(user.id, p.businessId);
  await db.delete(schema.generatedPosts).where(eq(schema.generatedPosts.id, id));
  revalidatePath("/dashboard/business");
}

// ---------- folders & content ----------

export async function createFolder(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { error: "Въведете име на папката." };
  const [f] = await db.insert(schema.folders).values({ businessId: b.id, name }).returning();
  redirect(`/dashboard/content/${f.id}`);
}

async function ownedFolder(userId: string, folderId: string) {
  const [f] = await db.select().from(schema.folders).where(eq(schema.folders.id, folderId));
  if (!f) throw new Error("Папката не съществува.");
  const b = await ownedBusiness(userId, f.businessId);
  return { folder: f, business: b };
}

async function ownedItem(userId: string, itemId: string) {
  const [i] = await db.select().from(schema.contentItems).where(eq(schema.contentItems.id, itemId));
  if (!i) throw new Error("Файлът не съществува.");
  const b = await ownedBusiness(userId, i.businessId);
  return { item: i, business: b };
}

export async function renameFolder(form: FormData) {
  const user = await requireUser();
  const { folder } = await ownedFolder(user.id, String(form.get("folderId")));
  const name = String(form.get("name") ?? "").trim();
  if (name) await db.update(schema.folders).set({ name }).where(eq(schema.folders.id, folder.id));
  revalidatePath(`/dashboard/content/${folder.id}`);
}

export async function deleteFolder(form: FormData) {
  const user = await requireUser();
  const { folder } = await ownedFolder(user.id, String(form.get("folderId")));
  await db.delete(schema.folders).where(eq(schema.folders.id, folder.id));
  redirect("/dashboard/content");
}

const BLOB_HOST = /\.blob\.vercel-storage\.com$/;

export async function registerUpload(input: {
  folderId: string;
  url: string;
  pathname: string;
  contentType: string;
  size: number;
  name: string;
}) {
  const user = await requireUser();
  const { folder, business } = await ownedFolder(user.id, input.folderId);
  const host = new URL(input.url).host;
  const local =
    (process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_UPLOADS === "1") && input.url.includes("/uploads/");
  if (!BLOB_HOST.test(host) && !local) throw new Error("Невалиден адрес на файла.");
  const title = input.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim() || "Видео";
  const [item] = await db
    .insert(schema.contentItems)
    .values({
      folderId: folder.id,
      businessId: business.id,
      title,
      fileUrl: input.url,
      filePath: input.pathname,
      mimeType: input.contentType || "video/mp4",
      sizeBytes: input.size,
    })
    .returning();
  // by default target every enabled channel of the business
  const conns = await db
    .select({ id: schema.connections.id })
    .from(schema.connections)
    .where(and(eq(schema.connections.businessId, business.id), eq(schema.connections.enabled, true), inArray(schema.connections.kind, PUBLISH_KINDS)));
  if (conns.length) await db.insert(schema.itemTargets).values(conns.map((c) => ({ itemId: item.id, connectionId: c.id })));
  revalidatePath(`/dashboard/content/${folder.id}`);
  return item.id;
}

const ItemSchema = z.object({
  title: z.string().trim().min(1, "Въведете заглавие."),
  caption: z.string().default(""),
  scheduleMode: z.enum(["per_day", "interval"]),
  perDay: z.coerce.number().int().min(1).max(24),
  intervalHours: z.coerce.number().min(0.25).max(168),
  windowStart: z.coerce.number().int().min(0).max(23),
  windowEnd: z.coerce.number().int().min(1).max(24),
});

export async function updateItem(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const { item, business } = await ownedItem(user.id, String(form.get("itemId")));
  const parsed = ItemSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const active = form.get("active") === "on";
  const targets = form.getAll("targets").map(String);
  const data = parsed.data;
  const scheduleChanged =
    data.scheduleMode !== item.scheduleMode ||
    data.perDay !== item.perDay ||
    data.intervalHours !== item.intervalHours ||
    data.windowStart !== item.windowStart ||
    data.windowEnd !== item.windowEnd ||
    active !== item.active;
  const nextRunAt = active
    ? scheduleChanged || !item.nextRunAt
      ? computeNextRun(data, business.timezone, new Date(), item.lastRunAt)
      : item.nextRunAt
    : null;
  await db.update(schema.contentItems).set({ ...data, active, nextRunAt }).where(eq(schema.contentItems.id, item.id));

  // replace targets with owned connections only
  const owned = targets.length
    ? await db
        .select({ id: schema.connections.id })
        .from(schema.connections)
        .where(and(eq(schema.connections.businessId, business.id), inArray(schema.connections.id, targets)))
    : [];
  await db.delete(schema.itemTargets).where(eq(schema.itemTargets.itemId, item.id));
  if (owned.length) await db.insert(schema.itemTargets).values(owned.map((c) => ({ itemId: item.id, connectionId: c.id })));
  revalidatePath(`/dashboard/content/${item.folderId}`);
  if (active && !owned.length) return { error: "Записано, но не сте избрали канал, така че нищо няма да се публикува." };
  return { ok: "Записано." };
}

export async function applyScheduleToFolder(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const { folder, business } = await ownedFolder(user.id, String(form.get("folderId")));
  const parsed = ItemSchema.omit({ title: true, caption: true }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const active = form.get("active") === "on";
  const items = await db.select().from(schema.contentItems).where(eq(schema.contentItems.folderId, folder.id));
  const now = new Date();
  for (const it of items) {
    await db
      .update(schema.contentItems)
      .set({ ...parsed.data, active, nextRunAt: active ? computeNextRun(parsed.data, business.timezone, now, it.lastRunAt) : null })
      .where(eq(schema.contentItems.id, it.id));
  }
  revalidatePath(`/dashboard/content/${folder.id}`);
  return { ok: `Графикът е приложен към ${items.length} файла.` };
}

export async function deleteItem(form: FormData) {
  const user = await requireUser();
  const { item } = await ownedItem(user.id, String(form.get("itemId")));
  await db.delete(schema.contentItems).where(eq(schema.contentItems.id, item.id));
  if (process.env.BLOB_READ_WRITE_TOKEN && BLOB_HOST.test(new URL(item.fileUrl).host)) {
    const { del } = await import("@vercel/blob");
    await del(item.fileUrl).catch(() => {});
  }
  revalidatePath(`/dashboard/content/${item.folderId}`);
}

export async function generateCaptionAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const { item, business } = await ownedItem(user.id, String(form.get("itemId")));
  try {
    await requireAccess(business.id);
    const caption = await captionForVideo(business.analysis ?? null, business.name, business.language, item.title);
    await db.update(schema.contentItems).set({ caption }).where(eq(schema.contentItems.id, item.id));
    revalidatePath(`/dashboard/content/${item.folderId}`);
    return { ok: "Текстът е готов." };
  } catch (e) {
    return { error: msg(e) };
  }
}

export async function applyGeneratedPost(form: FormData) {
  const user = await requireUser();
  const { item } = await ownedItem(user.id, String(form.get("itemId")));
  const [p] = await db.select().from(schema.generatedPosts).where(eq(schema.generatedPosts.id, String(form.get("postId"))));
  if (!p || p.businessId !== item.businessId) return;
  const caption = `${p.hook}\n\n${p.body}${p.hashtags ? `\n\n${p.hashtags}` : ""}`;
  await db.update(schema.contentItems).set({ caption }).where(eq(schema.contentItems.id, item.id));
  revalidatePath(`/dashboard/content/${item.folderId}`);
}

export async function publishNowAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const { item, business } = await ownedItem(user.id, String(form.get("itemId")));
  try {
    await requireAccess(business.id);
  } catch (e) {
    return { error: msg(e) };
  }
  const res = await publishItemNow(item, business);
  revalidatePath(`/dashboard/content/${item.folderId}`);
  if (!res.length) return { error: "Няма избрани канали за този файл." };
  const failed = res.filter((r) => r.status === "failed");
  if (failed.length) return { error: `Грешка в ${failed.length} от ${res.length} канала: ${failed[0].error}` };
  return { ok: `Изпратено към ${res.length} канала.` };
}

// ---------- connections ----------

export async function updateConnection(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("connectionId"));
  const [c] = await db.select().from(schema.connections).where(eq(schema.connections.id, id));
  if (!c) return;
  await ownedBusiness(user.id, c.businessId);
  const mode = String(form.get("repeat") ?? "once");
  const hours = Number(form.get("cooldown") ?? 0);
  const meta = { ...c.meta };
  if (form.has("categoryId")) meta.categoryId = String(form.get("categoryId")).trim() || null;
  await db
    .update(schema.connections)
    .set({
      // Pages and their Instagram accounts are switched by choosing a Page, not one by one.
      enabled: ["facebook_page", "instagram"].includes(c.kind) ? c.enabled : form.get("enabled") === "on",
      repeatCooldownHours: mode === "once" ? null : Math.max(0, hours),
      meta,
    })
    .where(eq(schema.connections.id, id));
  revalidatePath("/dashboard/channels");
}

export async function deleteConnection(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("connectionId"));
  const [c] = await db.select().from(schema.connections).where(eq(schema.connections.id, id));
  if (!c) return;
  const b = await ownedBusiness(user.id, c.businessId);
  await db.delete(schema.connections).where(eq(schema.connections.id, id));
  if (c.kind === "facebook_page") await resolvePageChoice(b);
  revalidatePath("/dashboard/channels");
  revalidatePath("/dashboard");
}

/** The one Facebook Page (with its Instagram) this business publishes to. */
export async function selectPage(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("connectionId"));
  const [c] = await db.select().from(schema.connections).where(eq(schema.connections.id, id));
  if (!c || c.kind !== "facebook_page") return;
  const b = await ownedBusiness(user.id, c.businessId);
  await choosePage(b, c.id);
  if (typeof c.meta?.picture !== "string") await refreshPictures(b.id).catch(() => 0);
  revalidatePath("/dashboard/channels");
  revalidatePath("/dashboard");
}

export async function refreshStatsAction(form: FormData) {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  await refreshStats(100, b.id);
  revalidatePath("/dashboard/stats");
}

const BoostSchema = z.object({
  adAccountId: z.string().trim().min(1, "Изберете рекламен акаунт."),
  boostDailyBudget: z.coerce.number().min(1, "Минимум 1 на ден.").max(1000),
  boostDays: z.coerce.number().int().min(1).max(30),
  boostCountry: z.string().trim().length(2, "Код на държава от 2 букви, напр. BG."),
  boostAgeMin: z.coerce.number().int().min(18).max(65),
  boostAgeMax: z.coerce.number().int().min(18).max(65),
});

export async function updateBoost(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const parsed = BoostSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!b.adAccounts.some((a) => a.id === parsed.data.adAccountId)) return { error: "Непознат рекламен акаунт." };
  await db
    .update(schema.businesses)
    .set({ ...parsed.data, boostCountry: parsed.data.boostCountry.toUpperCase(), boostEnabled: form.get("boostEnabled") === "on" })
    .where(eq(schema.businesses.id, b.id));
  revalidatePath("/dashboard/channels");
  return { ok: "Записано." };
}

// ---------- own group ----------

export async function updateGroup(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const groupUrl = String(form.get("groupUrl") ?? "").trim();
  if (groupUrl && !/^https:\/\/(www\.|m\.)?(facebook\.com|fb\.com)\/groups\//.test(groupUrl))
    return { error: "Поставете линк към Facebook група: https://www.facebook.com/groups/…" };
  await db
    .update(schema.businesses)
    .set({
      groupUrl,
      ctaText: String(form.get("ctaText") ?? "").trim() || "👉 Влез в нашата група:",
      appendCta: form.get("appendCta") === "on",
      adLinkTarget: form.get("adLinkTarget") === "group" ? "group" : "site",
    })
    .where(eq(schema.businesses.id, b.id));
  revalidatePath("/dashboard/channels");
  return { ok: "Записано." };
}

// ---------- newsletter ----------

export async function updateNewsletterSettings(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const weekday = Number(form.get("newsletterWeekday"));
  const hour = Number(form.get("newsletterHour"));
  if (!(weekday >= 0 && weekday <= 6 && hour >= 0 && hour <= 23)) return { error: "Невалиден ден или час." };
  await db
    .update(schema.businesses)
    .set({ newsletterEnabled: form.get("newsletterEnabled") === "on", newsletterWeekday: weekday, newsletterHour: hour })
    .where(eq(schema.businesses.id, b.id));
  revalidatePath("/dashboard/email");
  return { ok: "Записано." };
}

export async function importContacts(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  if (form.get("consent") !== "on") return { error: "Потвърдете, че тези хора са се съгласили да получават имейли от вас." };
  const { randomBytes } = await import("node:crypto");
  const rows = String(form.get("list") ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [email, ...rest] = l.split(/[,;\t]/).map((x) => x.trim());
      return { email: email.toLowerCase(), name: rest.join(" ").trim() };
    })
    .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));
  if (!rows.length) return { error: "Не са намерени валидни имейли." };
  const inserted = await db
    .insert(schema.contacts)
    .values(rows.map((r) => ({ ...r, businessId: b.id, source: "import", unsubscribeToken: randomBytes(18).toString("base64url") })))
    .onConflictDoNothing()
    .returning({ id: schema.contacts.id });
  revalidatePath("/dashboard/email");
  return { ok: `Добавени: ${inserted.length} (дубликатите са пропуснати).` };
}

export async function deleteContact(form: FormData) {
  const user = await requireUser();
  const [c] = await db.select().from(schema.contacts).where(eq(schema.contacts.id, String(form.get("contactId"))));
  if (!c) return;
  await ownedBusiness(user.id, c.businessId);
  await db.delete(schema.contacts).where(eq(schema.contacts.id, c.id));
  revalidatePath("/dashboard/email");
}

export async function sendNewsletterNow(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const { composeNewsletter, sendBatch } = await import("@/lib/newsletter");
  const [gmail] = await db
    .select({ id: schema.connections.id })
    .from(schema.connections)
    .where(and(eq(schema.connections.businessId, b.id), eq(schema.connections.kind, "gmail")));
  if (!gmail) return { error: "Първо свържете Gmail." };
  try {
    const nl = await composeNewsletter(b);
    const sent = await sendBatch(nl, 80);
    revalidatePath("/dashboard/email");
    return { ok: `Бюлетинът „${nl.subject}“ е създаден. Изпратени досега: ${sent}. Останалите тръгват автоматично.` };
  } catch (e) {
    return { error: msg(e) };
  }
}

