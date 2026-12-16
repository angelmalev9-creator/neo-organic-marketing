"use server";
import { revalidatePath } from "next/cache";
import { and, eq, gt, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ownedBusiness } from "@/lib/business";
import { redrawPostVisual } from "@/lib/plan";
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
  const perWeek = Math.min(7, Math.max(1, Number(form.get("postsPerWeek")) || 4));
  const time = String(form.get("time") ?? "10:00");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "Въведете час във формат 10:00." };
  const targets = form.getAll("target").map(String);
  await db
    .update(schema.businesses)
    .set({ planPostsPerWeek: perWeek, planTime: time, planAutoApprove: form.get("autoApprove") === "on", planNetworks: targets })
    .where(eq(schema.businesses.id, b.id));
  refresh();
  return { ok: "Запазено. Важи за следващия план." };
}

export async function approveAll(form: FormData) {
  const user = await requireUser();
  const b = await ownedBusiness(user.id, String(form.get("businessId")));
  await db
    .update(schema.planPosts)
    .set({ status: "approved", updatedAt: new Date() })
    .where(and(eq(schema.planPosts.businessId, b.id), eq(schema.planPosts.status, "draft")));
  await db.update(schema.businesses).set({ planActive: true }).where(eq(schema.businesses.id, b.id));
  refresh();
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
