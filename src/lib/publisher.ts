import "server-only";
import { and, desc, eq, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { db, schema } from "./db";
import type { Business, Connection, ContentItem, Publication } from "./db/schema";
import { accessMap } from "./billing";
import { decrypt, encrypt } from "./crypto";
import { CHANNELS } from "./channels";
import { PUBLISH_KINDS } from "./channel-labels";
import { googleToken } from "./channels/youtube";
import { computeNextRun } from "./schedule";
import { aiConfigured, captionForVideo } from "./ai";
import { boostVideo } from "./channels/meta";

export async function tokenFor(conn: Connection): Promise<string> {
  if (conn.kind === "youtube" || conn.kind === "gmail") {
    const fresh = conn.tokenExpiresAt && conn.tokenExpiresAt.getTime() > Date.now() + 120_000;
    if (fresh && conn.accessTokenEnc) return decrypt(conn.accessTokenEnc);
    const refresh = decrypt(conn.refreshTokenEnc);
    if (!refresh) throw new Error("Връзката с Google изтече. Свържете профила отново.");
    const t = await googleToken({ grant_type: "refresh_token", refresh_token: refresh });
    await db
      .update(schema.connections)
      .set({ accessTokenEnc: encrypt(t.access_token), tokenExpiresAt: new Date(Date.now() + t.expires_in * 1000) })
      .where(eq(schema.connections.id, conn.id));
    return t.access_token;
  }
  return decrypt(conn.accessTokenEnc);
}

function errMessage(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

async function ensureCaption(item: ContentItem, biz: Business): Promise<string> {
  if (item.caption.trim()) return item.caption;
  if (!aiConfigured()) return item.title;
  try {
    const caption = await captionForVideo(biz.analysis ?? null, biz.name, biz.language, item.title);
    await db.update(schema.contentItems).set({ caption }).where(eq(schema.contentItems.id, item.id));
    item.caption = caption;
    return caption;
  } catch {
    return item.title;
  }
}

/** Whether this item may be posted to this connection now, given the connection's repeat rule. */
async function cooldownAllows(item: ContentItem, conn: Connection, now: Date) {
  const [last] = await db
    .select({ createdAt: schema.publications.createdAt })
    .from(schema.publications)
    .where(
      and(
        eq(schema.publications.itemId, item.id),
        eq(schema.publications.connectionId, conn.id),
        inArray(schema.publications.status, ["published", "processing"]),
      ),
    )
    .orderBy(desc(schema.publications.createdAt))
    .limit(1);
  if (!last) return true;
  if (conn.repeatCooldownHours == null) return false;
  return now.getTime() - last.createdAt.getTime() >= conn.repeatCooldownHours * 3600_000;
}

/** Adds the "join our group" call to action. */
export function withCta(caption: string, biz: Business, _kind: string) {
  if (!biz.appendCta || !biz.groupUrl || caption.includes(biz.groupUrl)) return caption;
  return `${caption.trim()}\n\n${biz.ctaText.trim()} ${biz.groupUrl}`;
}

export async function publishTo(item: ContentItem, conn: Connection, biz: Business): Promise<Publication> {
  const caption = withCta(await ensureCaption(item, biz), biz, conn.kind);
  const [pub] = await db
    .insert(schema.publications)
    .values({ itemId: item.id, connectionId: conn.id, businessId: biz.id, status: "processing", caption })
    .returning();
  const channel = CHANNELS[conn.kind];
  try {
    if (!channel) throw new Error(`Непознат канал: ${conn.kind}`);
    const token = await tokenFor(conn);
    const res = await channel.publish({ conn, token }, item, caption);
    const [updated] = await db
      .update(schema.publications)
      .set({
        status: res.status,
        externalId: res.externalId ?? null,
        externalUrl: res.externalUrl ?? null,
        meta: res.meta ?? {},
        publishedAt: res.status === "published" ? new Date() : null,
      })
      .where(eq(schema.publications.id, pub.id))
      .returning();
    if (conn.lastError) await db.update(schema.connections).set({ lastError: null }).where(eq(schema.connections.id, conn.id));
    return updated;
  } catch (e) {
    const error = errMessage(e);
    await db.update(schema.connections).set({ lastError: error }).where(eq(schema.connections.id, conn.id));
    const [updated] = await db
      .update(schema.publications)
      .set({ status: "failed", error })
      .where(eq(schema.publications.id, pub.id))
      .returning();
    return updated;
  }
}

async function targetsFor(itemId: string) {
  const rows = await db
    .select({ conn: schema.connections })
    .from(schema.itemTargets)
    .innerJoin(schema.connections, eq(schema.itemTargets.connectionId, schema.connections.id))
    .where(and(eq(schema.itemTargets.itemId, itemId), eq(schema.connections.enabled, true), inArray(schema.connections.kind, PUBLISH_KINDS)));
  return rows.map((r) => r.conn);
}

/** Publish one item to all its channels now (manual "publish now"), ignoring repeat rules. */
export async function publishItemNow(item: ContentItem, biz: Business) {
  const conns = await targetsFor(item.id);
  const results: Publication[] = [];
  for (const conn of conns) results.push(await publishTo(item, conn, biz));
  return results;
}

/** Run every item whose time has come. Safe to call often and concurrently. */
export async function runDue(now = new Date(), budgetMs = 200_000) {
  const started = Date.now();
  const due = await db
    .select({ item: schema.contentItems, biz: schema.businesses })
    .from(schema.contentItems)
    .innerJoin(schema.businesses, eq(schema.contentItems.businessId, schema.businesses.id))
    .where(and(eq(schema.contentItems.active, true), lte(schema.contentItems.nextRunAt, now)))
    .orderBy(schema.contentItems.nextRunAt)
    .limit(25);

  const access = await accessMap(due.map((d) => d.biz.id), now);
  const summary = { claimed: 0, published: 0, processing: 0, failed: 0, skipped: 0 };
  for (const { item, biz } of due) {
    if (Date.now() - started > budgetMs) break;
    const next = computeNextRun(item, biz.timezone, now, item.nextRunAt);
    // claim: only one runner moves next_run_at forward
    const claimed = await db
      .update(schema.contentItems)
      .set({ nextRunAt: next, lastRunAt: now })
      .where(and(eq(schema.contentItems.id, item.id), eq(schema.contentItems.active, true), lte(schema.contentItems.nextRunAt, now)))
      .returning({ id: schema.contentItems.id });
    if (!claimed.length) continue;
    // Without a trial or a subscription its turn passes and nothing goes out.
    if (!access.get(biz.id)?.allowed) continue;
    summary.claimed++;
    for (const conn of await targetsFor(item.id)) {
      if (!(await cooldownAllows(item, conn, now))) {
        summary.skipped++;
        continue;
      }
      const pub = await publishTo(item, conn, biz);
      if (pub.status === "published") summary.published++;
      else if (pub.status === "processing") summary.processing++;
      else summary.failed++;
    }
  }
  return summary;
}

/** Promote a newly published Facebook video once per content item, when the business has boosting on. */
export async function maybeBoost(pub: Publication, conn: Connection) {
  if (conn.kind !== "facebook_page" || pub.status !== "published" || !pub.externalId) return;
  const [biz] = await db.select().from(schema.businesses).where(eq(schema.businesses.id, pub.businessId));
  if (!biz?.boostEnabled || !biz.adAccountId || !biz.metaUserTokenEnc) return;
  const already = await db
    .select({ id: schema.publications.id })
    .from(schema.publications)
    .where(and(eq(schema.publications.itemId, pub.itemId), sql`${schema.publications.meta} ? 'boost'`))
    .limit(1);
  if (already.length) return;
  const [item] = await db.select().from(schema.contentItems).where(eq(schema.contentItems.id, pub.itemId));
  let boost: Record<string, unknown>;
  try {
    boost = await boostVideo(decrypt(biz.metaUserTokenEnc), conn.externalId, pub.externalId, pub.caption, item?.title ?? "Видео", {
      adAccountId: biz.adAccountId,
      dailyBudget: biz.boostDailyBudget,
      days: biz.boostDays,
      country: biz.boostCountry,
      ageMin: biz.boostAgeMin,
      ageMax: biz.boostAgeMax,
      keywords: biz.analysis?.keywords ?? [],
      link: biz.adLinkTarget === "group" && biz.groupUrl ? biz.groupUrl : biz.websiteUrl,
    });
    boost.at = new Date().toISOString();
  } catch (e) {
    boost = { error: errMessage(e), at: new Date().toISOString() };
  }
  await db
    .update(schema.publications)
    .set({ meta: { ...pub.meta, boost } })
    .where(eq(schema.publications.id, pub.id));
}

/** Finish two-step publications (Facebook Reels, Instagram). */
export async function continueProcessing() {
  const rows = await db
    .select({ pub: schema.publications, conn: schema.connections })
    .from(schema.publications)
    .innerJoin(schema.connections, eq(schema.publications.connectionId, schema.connections.id))
    .where(
      and(
        eq(schema.publications.status, "processing"),
        gte(schema.publications.createdAt, new Date(Date.now() - 24 * 3600_000)),
        sql`(${schema.publications.meta} ? 'containerId' or ${schema.publications.meta} ? 'reelVideoId')`,
      ),
    )
    .limit(30);
  let done = 0;
  for (const { pub, conn } of rows) {
    const channel = CHANNELS[conn.kind];
    if (!channel?.continue) continue;
    try {
      const res = await channel.continue({ conn, token: await tokenFor(conn) }, pub);
      if (!res) continue;
      const [updated] = await db
        .update(schema.publications)
        .set({
          status: res.status,
          externalId: res.externalId ?? pub.externalId,
          externalUrl: res.externalUrl ?? pub.externalUrl,
          publishedAt: res.status === "published" ? new Date() : null,
        })
        .where(eq(schema.publications.id, pub.id))
        .returning();
      await maybeBoost(updated, conn);
      done++;
    } catch (e) {
      await db
        .update(schema.publications)
        .set({ status: "failed", error: errMessage(e) })
        .where(eq(schema.publications.id, pub.id));
    }
  }
  return done;
}

/** Refresh view/like/comment counts for recent publications. */
export async function refreshStats(limit = 40, businessId?: string) {
  const hourAgo = new Date(Date.now() - 3600_000);
  const conds = [
    eq(schema.publications.status, "published"),
    gte(schema.publications.publishedAt, new Date(Date.now() - 45 * 86400_000)),
    or(isNull(schema.publications.statsUpdatedAt), lt(schema.publications.statsUpdatedAt, hourAgo)),
  ];
  if (businessId) conds.push(eq(schema.publications.businessId, businessId));
  const rows = await db
    .select({ pub: schema.publications, conn: schema.connections })
    .from(schema.publications)
    .innerJoin(schema.connections, eq(schema.publications.connectionId, schema.connections.id))
    .where(and(...conds))
    .orderBy(schema.publications.statsUpdatedAt)
    .limit(limit);
  let updated = 0;
  for (const { pub, conn } of rows) {
    const channel = CHANNELS[conn.kind];
    try {
      const s = channel?.stats ? await channel.stats({ conn, token: await tokenFor(conn) }, pub) : {};
      await db
        .update(schema.publications)
        .set({
          views: s.views ?? pub.views,
          likes: s.likes ?? pub.likes,
          comments: s.comments ?? pub.comments,
          statsUpdatedAt: new Date(),
        })
        .where(eq(schema.publications.id, pub.id));
      updated++;
    } catch {
      await db.update(schema.publications).set({ statsUpdatedAt: new Date() }).where(eq(schema.publications.id, pub.id));
    }
  }
  return updated;
}
