"use server";
import { revalidatePath } from "next/cache";
import { and, eq, gt, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ownedBusiness } from "@/lib/business";
import { accessFor } from "@/lib/billing";
import { approvePlan, approvePost, moreLikeThis, redrawPostVisual, redrawUpcoming, storeLogo } from "@/lib/plan";
import { findLogo, logoFromUpload } from "@/lib/design/logo";
import { isAvif, isJpegFile, isWebp, toPng } from "@/lib/design/webp";
import { scanSite } from "@/lib/site-scan";
import { zonedInstant } from "@/lib/schedule";
import type { FormState } from "./auth";

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function ownedPost(postId: string) {
  const user = await requireUser();
  const [row] = await db
    .select({ post: schema.planPosts, biz: schema.businesses })
    .from(schema.planPosts)
    .innerJoin(schema.businesses, eq(schema.planPosts.businessId, schema.businesses.id))
    .where(and(eq(schema.planPosts.id, postId), eq(schema.businesses.userId, user.id)));
  if (!row) throw new Error("Няма достъп.");
  return row;
}

function refresh(postId?: string) {
  revalidatePath("/dashboard");
  if (postId) revalidatePath(`/dashboard/plan/${postId}`);
}

export async function savePlanSettings(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const { limits } = await accessFor(b.id);
  const perWeek = Math.min(limits.postsPerWeek, Math.max(1, Number(form.get("postsPerWeek")) || 4));
  const time = String(form.get("time") ?? "10:00");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "Въведете час във формат 10:00." };
  const targets = form.getAll("target").map(String);
  const videos = Math.min(perWeek, limits.videosPerWeek, Math.max(0, Number(form.get("videosPerWeek")) || 0));
  await db
    .update(schema.businesses)
    .set({ planPostsPerWeek: perWeek, planVideosPerWeek: videos, planTime: time, planAutoApprove: form.get("autoApprove") === "on", planNetworks: targets })
    .where(eq(schema.businesses.id, b.id));
  refresh();
  return { ok: "Запазено. Важи за следващия план." };
}

/** Approves the whole plan. Posts whose date has passed move to the next free days, never all at once. */
export async function approveAll(form: FormData) {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  await approvePlan(b.id);
  refresh();
}

export type Decision = { ok: true; at: string | null } | { ok: false; error: string };

/** One decision from the approval deck: approve, take out, or put back to wait. */
export async function decidePost(id: string, decision: "approved" | "skipped" | "draft"): Promise<Decision> {
  try {
    if (!["approved", "skipped", "draft"].includes(decision)) return { ok: false, error: "Непознато действие." };
    const { post } = await ownedPost(String(id));
    if (!["draft", "approved", "skipped", "failed"].includes(post.status)) return { ok: false, error: "Публикацията вече е излязла." };
    if (decision === "approved") {
      const at = await approvePost(post);
      return at ? { ok: true, at: at.toISOString() } : { ok: false, error: "Публикацията вече е излязла." };
    }
    const done = await db
      .update(schema.planPosts)
      .set({ status: decision, error: null, updatedAt: new Date() })
      .where(and(eq(schema.planPosts.id, post.id), inArray(schema.planPosts.status, ["draft", "approved", "skipped", "failed"])))
      .returning({ id: schema.planPosts.id });
    return done.length ? { ok: true, at: null } : { ok: false, error: "Публикацията вече е излязла." };
  } catch (e) {
    return { ok: false, error: msg(e) };
  }
}

/** The deck was closed: the dashboard shows the decisions. */
export async function deckClosed() {
  await requireUser();
  refresh();
}

export async function similarPost(_: FormState, form: FormData): Promise<FormState> {
  try {
    const { post, biz } = await ownedPost(String(form.get("id")));
    const { at } = await moreLikeThis(post);
    refresh(post.id);
    const when = new Intl.DateTimeFormat("bg-BG", { timeZone: biz.timezone, weekday: "long", day: "numeric", month: "long" }).format(at);
    return { ok: `Готово: нов пост за ${when}. Чака одобрение.` };
  } catch (e) {
    return { error: msg(e) };
  }
}

export async function toggleAutopilot(form: FormData) {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const on = form.get("on") === "1";
  await db.update(schema.businesses).set({ planActive: on }).where(eq(schema.businesses.id, b.id));
  // Paused: approved posts wait as drafts, so nothing goes out until the plan runs again;
  // running again approves the upcoming ones.
  await db
    .update(schema.planPosts)
    .set({ status: on ? "approved" : "draft", updatedAt: new Date() })
    .where(and(eq(schema.planPosts.businessId, b.id), eq(schema.planPosts.status, on ? "draft" : "approved"), gt(schema.planPosts.scheduledAt, new Date())));
  refresh();
}

export async function setPostStatus(form: FormData) {
  const id = String(form.get("id"));
  const status = String(form.get("status"));
  if (!["approved", "draft", "skipped"].includes(status)) return;
  const { post } = await ownedPost(id);
  if (!["draft", "approved", "skipped", "failed"].includes(post.status)) return;
  if (status === "approved") {
    await approvePost(post);
    refresh(id);
    return;
  }
  await db
    .update(schema.planPosts)
    .set({ status, error: null, updatedAt: new Date() })
    .where(and(eq(schema.planPosts.id, id), inArray(schema.planPosts.status, ["draft", "approved", "skipped", "failed"])));
  refresh(id);
}

export async function updatePlanPost(_: FormState, form: FormData): Promise<FormState> {
  const id = String(form.get("id"));
  try {
    const { post, biz } = await ownedPost(id);
    if (["publishing", "published"].includes(post.status)) return { error: "Публикацията вече е излязла." };
    const caption = String(form.get("caption") ?? "").trim();
    if (caption.length < 5) return { error: "Текстът е твърде кратък." };
    const date = String(form.get("date") ?? "");
    const time = String(form.get("time") ?? "");
    let scheduledAt = post.scheduledAt;
    const d = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const t = time.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    if (d && t) scheduledAt = zonedInstant(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]) + Number(t[2]) / 60, biz.timezone);
    if (scheduledAt.getTime() !== post.scheduledAt.getTime() && scheduledAt < new Date()) return { error: "Тази дата вече мина. Изберете бъдещ ден и час." };
    await db.update(schema.planPosts).set({ caption: caption.slice(0, 2200), scheduledAt, updatedAt: new Date() }).where(eq(schema.planPosts.id, id));
    refresh(id);
    return { ok: "Запазено." };
  } catch (e) {
    return { error: msg(e) };
  }
}

export async function redrawPlanVisual(_: FormState, form: FormData): Promise<FormState> {
  const id = String(form.get("id"));
  try {
    const { post } = await ownedPost(id);
    if (["publishing", "published"].includes(post.status)) return { error: "Публикацията вече е излязла." };
    await redrawPostVisual(id, { headline: String(form.get("headline") ?? ""), sub: String(form.get("sub") ?? ""), cta: String(form.get("cta") ?? "") });
    refresh(id);
    return { ok: "Визията е обновена." };
  } catch (e) {
    return { error: msg(e) };
  }
}

export async function uploadLogo(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  if (!b.brand) return { error: "Първо AI трябва да научи бизнеса." };
  const file = form.get("logo");
  if (!(file instanceof File) || !file.size) return { error: "Изберете файл с логото." };
  if (file.size > 3_000_000) return { error: "Файлът е над 3 MB." };
  let buf: Buffer = Buffer.from(await file.arrayBuffer());
  // WebP, AVIF and JPEG become PNG first, so their background can be taken away.
  if (isWebp(buf) || isAvif(buf) || isJpegFile(buf)) buf = (await toPng(buf)) ?? buf;
  const asset = logoFromUpload(buf, file.type);
  if (!asset) return { error: "Качете логото като PNG, SVG, WebP или JPG." };
  try {
    const info = await storeLogo(b.id, asset, true);
    await db.update(schema.businesses).set({ brand: { ...b.brand, logoInfo: info, logoChecked: new Date().toISOString() } }).where(eq(schema.businesses.id, b.id));
  } catch (e) {
    return { error: msg(e) };
  }
  revalidatePath("/dashboard/business");
  return { ok: "Логото е качено. Обновете визиите, за да го сложите и на тях." };
}

export async function findLogoOnSite(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  if (!b.brand) return { error: "Първо AI трябва да научи бизнеса." };
  try {
    const found = await findLogo((await scanSite(b.websiteUrl)).logos);
    if (!found) return { error: "На сайта не намерих лого, което да се изчисти. Качете го като файл." };
    const info = await storeLogo(b.id, found);
    await db.update(schema.businesses).set({ brand: { ...b.brand, logoInfo: info, logoChecked: new Date().toISOString() } }).where(eq(schema.businesses.id, b.id));
  } catch (e) {
    return { error: msg(e) };
  }
  revalidatePath("/dashboard/business");
  return { ok: "Намерих логото на сайта." };
}

export async function redrawAllVisuals(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  const r = await redrawUpcoming(b.id);
  refresh();
  return r.total ? { ok: `Обнових ${r.done} от ${r.total} визии.` } : { ok: "Още няма готови визии: новите ще са с логото." };
}
