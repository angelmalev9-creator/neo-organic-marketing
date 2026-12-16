import "server-only";
import { and, desc, eq, gte, isNotNull, ne, or, isNull, sql } from "drizzle-orm";
import { db, schema } from "./db";
import type { Business, Newsletter } from "./db/schema";
import { writeNewsletter } from "./ai";
import { gmailSend } from "./gmail";
import { tokenFor } from "./publisher";
import { appUrl } from "./business";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

async function recentVideos(businessId: string, since: Date) {
  const rows = await db
    .select({ title: schema.contentItems.title, caption: schema.publications.caption, url: schema.publications.externalUrl, kind: schema.connections.kind })
    .from(schema.publications)
    .innerJoin(schema.contentItems, eq(schema.publications.itemId, schema.contentItems.id))
    .innerJoin(schema.connections, eq(schema.publications.connectionId, schema.connections.id))
    .where(and(eq(schema.publications.businessId, businessId), eq(schema.publications.status, "published"), isNotNull(schema.publications.externalUrl), gte(schema.publications.publishedAt, since)))
    .orderBy(desc(schema.publications.publishedAt));
  const order = ["youtube", "facebook_page", "instagram", "telegram", "discourse"];
  const byTitle = new Map<string, { title: string; caption: string; url: string; rank: number }>();
  for (const r of rows) {
    const rank = order.indexOf(r.kind);
    const cur = byTitle.get(r.title);
    if (!cur || rank < cur.rank) byTitle.set(r.title, { title: r.title, caption: r.caption, url: r.url!, rank });
  }
  return [...byTitle.values()].slice(0, 5);
}

export async function composeNewsletter(biz: Business) {
  const videos = await recentVideos(biz.id, new Date(Date.now() - 8 * 86400_000));
  const n = await writeNewsletter(biz.analysis ?? null, biz.name, biz.language, videos);
  const html = `<!doctype html><html><body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2933">
<span style="display:none">${esc(n.preheader)}</span>
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:12px;padding:32px">
<tr><td>
<h1 style="font-size:22px;margin:0 0 16px">${esc(biz.name)}</h1>
<p style="font-size:15px;line-height:1.6">${esc(n.intro)}</p>
${n.sections.map((s) => `<h2 style="font-size:17px;margin:24px 0 8px">${esc(s.title)}</h2><p style="font-size:15px;line-height:1.6;margin:0">${esc(s.text)}</p>`).join("\n")}
${videos.length ? `<h2 style="font-size:17px;margin:28px 0 8px">Видеа от седмицата</h2><ul style="padding-left:18px;font-size:15px;line-height:1.8">${videos.map((v) => `<li><a href="${esc(v.url)}" style="color:#059669">${esc(v.title)}</a></li>`).join("")}</ul>` : ""}
<p style="font-size:15px;line-height:1.6;margin-top:24px">${esc(n.closing)}</p>
${biz.groupUrl ? `<p style="margin:24px 0"><a href="${esc(biz.groupUrl)}" style="background:#10b981;color:#000;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Влез в групата</a></p>` : ""}
${biz.websiteUrl ? `<p style="font-size:13px"><a href="${esc(biz.websiteUrl)}" style="color:#059669">${esc(biz.websiteUrl)}</a></p>` : ""}
<p style="font-size:12px;color:#8a94a6;margin-top:32px">Получавате този имейл, защото сте се абонирали за ${esc(biz.name)}. <a href="{{UNSUBSCRIBE}}" style="color:#8a94a6">Отписване</a></p>
</td></tr></table></td></tr></table></body></html>`;
  const [row] = await db.insert(schema.newsletters).values({ businessId: biz.id, subject: n.subject, html }).returning();
  await db.update(schema.businesses).set({ lastNewsletterAt: new Date() }).where(eq(schema.businesses.id, biz.id));
  return row;
}

/** Local weekday/hour for a time zone. */
function localNow(tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date());
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((p) => p.type === "weekday")!.value);
  return { weekday: wd, hour: Number(parts.find((p) => p.type === "hour")!.value) };
}

/** Create this week's newsletter for each business whose send time has come. */
export async function createDueNewsletters() {
  const list = await db
    .select()
    .from(schema.businesses)
    .where(
      and(
        eq(schema.businesses.newsletterEnabled, true),
        or(isNull(schema.businesses.lastNewsletterAt), sql`${schema.businesses.lastNewsletterAt} < now() - interval '6 days'`),
      ),
    );
  let created = 0;
  for (const biz of list) {
    const { weekday, hour } = localNow(biz.timezone);
    if (weekday !== biz.newsletterWeekday || hour < biz.newsletterHour) continue;
    const [gmail] = await db.select({ id: schema.connections.id }).from(schema.connections).where(and(eq(schema.connections.businessId, biz.id), eq(schema.connections.kind, "gmail")));
    if (!gmail) continue;
    try {
      await composeNewsletter(biz);
      created++;
    } catch (e) {
      await db.insert(schema.newsletters).values({ businessId: biz.id, subject: "—", html: "", status: "failed", error: (e as Error).message });
      await db.update(schema.businesses).set({ lastNewsletterAt: new Date() }).where(eq(schema.businesses.id, biz.id));
    }
  }
  return created;
}

/** Send the next batch of every newsletter that is still going out. Gmail limits: ~500/day personal, ~2000/day Workspace. */
export async function sendNewsletterBatches(perRun = 80) {
  const pending = await db.select().from(schema.newsletters).where(eq(schema.newsletters.status, "sending"));
  let sent = 0;
  for (const nl of pending) sent += await sendBatch(nl, perRun);
  return sent;
}

export async function sendBatch(nl: Newsletter, limit: number) {
  const [biz] = await db.select().from(schema.businesses).where(eq(schema.businesses.id, nl.businessId));
  const [gmail] = await db.select().from(schema.connections).where(and(eq(schema.connections.businessId, nl.businessId), eq(schema.connections.kind, "gmail")));
  if (!biz || !gmail) {
    await db.update(schema.newsletters).set({ status: "failed", error: "Няма свързан Gmail." }).where(eq(schema.newsletters.id, nl.id));
    return 0;
  }
  const batch = await db
    .select()
    .from(schema.contacts)
    .where(
      and(
        eq(schema.contacts.businessId, nl.businessId),
        eq(schema.contacts.subscribed, true),
        or(isNull(schema.contacts.lastNewsletterId), ne(schema.contacts.lastNewsletterId, nl.id)),
      ),
    )
    .limit(limit);
  if (!batch.length) {
    await db.update(schema.newsletters).set({ status: "sent", finishedAt: new Date() }).where(eq(schema.newsletters.id, nl.id));
    return 0;
  }
  let token: string;
  try {
    token = await tokenFor(gmail);
  } catch (e) {
    await db.update(schema.newsletters).set({ status: "failed", error: (e as Error).message }).where(eq(schema.newsletters.id, nl.id));
    return 0;
  }
  let sent = 0;
  for (const c of batch) {
    const unsubscribePage = `${appUrl()}/u/${c.unsubscribeToken}`;
    const unsubscribeUrl = `${appUrl()}/api/unsubscribe?t=${c.unsubscribeToken}`;
    try {
      await gmailSend(token, {
        from: gmail.externalId,
        fromName: biz.name,
        to: c.email,
        subject: nl.subject,
        html: nl.html.replace("{{UNSUBSCRIBE}}", unsubscribePage),
        unsubscribeUrl,
      });
      sent++;
    } catch (e) {
      const msg = (e as Error).message;
      // quota or auth problems: stop this run, keep the newsletter pending
      if (/quota|rate|limit|invalid_grant|unauthorized/i.test(msg)) {
        await db.update(schema.newsletters).set({ error: msg }).where(eq(schema.newsletters.id, nl.id));
        break;
      }
    }
    await db.update(schema.contacts).set({ lastNewsletterId: nl.id }).where(eq(schema.contacts.id, c.id));
  }
  await db.update(schema.newsletters).set({ sentCount: sql`${schema.newsletters.sentCount} + ${sent}` }).where(eq(schema.newsletters.id, nl.id));
  return sent;
}
