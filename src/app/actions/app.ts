"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { BIZ_COOKIE, ownedBusiness } from "@/lib/business";
import { analyzeBusiness, captionForVideo, findForums, generatePosts } from "@/lib/ai";
import { computeNextRun } from "@/lib/schedule";
import { encrypt } from "@/lib/crypto";
import { publishItemNow, refreshStats } from "@/lib/publisher";
import { telegramCheck } from "@/lib/channels/telegram";
import {
  detectForum,
  discourseCategories,
  discourseDecryptPayload,
  discourseKeyRequest,
  discourseWhoAmI,
  normalizeForumUrl,
} from "@/lib/channels/discourse";
import { DEFAULT_COOLDOWN, PUBLISH_KINDS } from "@/lib/channel-labels";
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
  await db.update(schema.businesses).set({ analysisStatus: "running", analysisError: null }).where(eq(schema.businesses.id, b.id));
  try {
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

export async function findForumsAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  try {
    const forums = await findForums(b.analysis ?? null, b.name, b.websiteUrl, b.language);
    await db.delete(schema.forumSuggestions).where(eq(schema.forumSuggestions.businessId, b.id));
    if (forums.length) await db.insert(schema.forumSuggestions).values(forums.map((f) => ({ ...f, businessId: b.id })));
    revalidatePath("/dashboard/communities");
    return { ok: `Намерени са ${forums.length} общности.` };
  } catch (e) {
    return { error: msg(e) };
  }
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
  const res = await publishItemNow(item, business);
  revalidatePath(`/dashboard/content/${item.folderId}`);
  if (!res.length) return { error: "Няма избрани канали за този файл." };
  const failed = res.filter((r) => r.status === "failed");
  if (failed.length) return { error: `Грешка в ${failed.length} от ${res.length} канала: ${failed[0].error}` };
  return { ok: `Изпратено към ${res.length} канала.` };
}

// ---------- connections ----------

export async function addTelegram(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const token = String(form.get("token") ?? "").trim();
  let chatId = String(form.get("chatId") ?? "").trim();
  if (!token || !chatId) return { error: "Въведете токен на бота и канал." };
  if (/^[A-Za-z][\w]{3,}$/.test(chatId)) chatId = `@${chatId}`;
  try {
    const info = await telegramCheck(token, chatId);
    await db.insert(schema.connections).values({
      businessId: b.id,
      kind: "telegram",
      name: info.title,
      url: info.username ? `https://t.me/${info.username}` : "",
      externalId: info.id,
      accessTokenEnc: encrypt(token),
      meta: { username: info.username, bot: info.bot },
      repeatCooldownHours: DEFAULT_COOLDOWN.telegram,
    });
    revalidatePath("/dashboard/channels");
    return { ok: `Свързан: ${info.title}` };
  } catch (e) {
    return { error: `Telegram: ${msg(e)}. Проверете, че ботът е администратор в канала.` };
  }
}

const DISC_COOKIE = "nom_disc";

export async function startDiscourse(_: FormState, form: FormData): Promise<FormState & { url?: string }> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  let site: string;
  try {
    site = normalizeForumUrl(String(form.get("site") ?? ""));
  } catch {
    return { error: "Невалиден адрес на форум." };
  }
  try {
    const f = await detectForum(site);
    if (!f.discourse)
      return { error: `${f.name} работи на ${f.engine}. Такива форуми не дават на приложения официален достъп за публикуване, затова не могат да се свържат. Свързват се форуми на Discourse.` };
  } catch (e) {
    return { error: msg(e) };
  }
  const req = discourseKeyRequest(site, "Neo Organic Marketing");
  (await cookies()).set(
    DISC_COOKIE,
    encrypt(JSON.stringify({ bid: b.id, site, nonce: req.nonce, pk: req.privateKey })),
    { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 30, secure: process.env.NODE_ENV === "production" },
  );
  return { ok: "Отворете форума и потвърдете достъпа.", url: req.url };
}

export async function finishDiscourse(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const raw = (await cookies()).get(DISC_COOKIE)?.value;
  if (!raw) return { error: "Заявката изтече. Започнете свързването отново." };
  const { decrypt } = await import("@/lib/crypto");
  const pending = JSON.parse(decrypt(raw)) as { bid: string; site: string; nonce: string; pk: string };
  const b = await ownedBusiness(user.id, pending.bid);
  try {
    const key = discourseDecryptPayload(String(form.get("payload") ?? ""), pending.pk, pending.nonce);
    const username = await discourseWhoAmI(pending.site, key);
    const categories = await discourseCategories(pending.site, key).catch(() => []);
    await db.insert(schema.connections).values({
      businessId: b.id,
      kind: "discourse",
      name: `${new URL(pending.site).host} (${username})`,
      url: pending.site,
      externalId: username,
      accessTokenEnc: encrypt(key),
      meta: { categoryId: String(form.get("categoryId") ?? "").trim() || (categories[0] ? String(categories[0].id) : null), categories },
      repeatCooldownHours: DEFAULT_COOLDOWN.discourse,
    });
    (await cookies()).delete(DISC_COOKIE);
    revalidatePath("/dashboard/channels");
    return { ok: "Форумът е свързан." };
  } catch (e) {
    return { error: `Неуспешно свързване: ${msg(e)}` };
  }
}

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
      enabled: form.get("enabled") === "on",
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
  await ownedBusiness(user.id, c.businessId);
  await db.delete(schema.connections).where(eq(schema.connections.id, id));
  revalidatePath("/dashboard/channels");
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

/** What kind of forum a site is, before connecting (Discourse can be connected; others can't). */
export type ForumCheck = { error?: string; ok?: string; discourse?: boolean; name?: string; site?: string } | undefined;
export async function checkForum(_: ForumCheck, form: FormData): Promise<ForumCheck> {
  await requireUser();
  let site: string;
  try {
    site = normalizeForumUrl(String(form.get("site") ?? ""));
  } catch {
    return { error: "Въведете адреса на форума, напр. forum.example.com" };
  }
  try {
    const f = await detectForum(site);
    if (f.discourse) return { ok: `${f.name} е форум на Discourse и може да се свърже.`, discourse: true, name: f.name, site };
    return {
      error: `${f.name} работи на ${f.engine}. Такива форуми не дават на приложения официален достъп за публикуване, затова не могат да се свържат автоматично: това би станало само с паролата ви и ботове, което форумите забраняват и наказват с бан. Свързват се форуми на Discourse.`,
      discourse: false,
      name: f.name,
      site,
    };
  } catch (e) {
    return { error: msg(e) };
  }
}
