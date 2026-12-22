import "server-only";
import { put } from "@vercel/blob";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "./db";
import { decrypt } from "./crypto";
import { GRAPH_VERSION } from "./channels/meta";

/**
 * One Facebook account can run many Pages. A business publishes to exactly one of them (and to
 * the Instagram account tied to that Page); the others stay listed so the owner can switch.
 */

type Conn = typeof schema.connections.$inferSelect;
type Biz = Pick<typeof schema.businesses.$inferSelect, "id" | "name" | "websiteUrl" | "planNetworks">;

const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht", ъ: "a", ь: "", ю: "yu", я: "ya",
};
const COMMON = new Set(["bg", "eu", "com", "net", "org", "www", "ltd", "eood", "ood", "ad", "the", "official", "bulgaria", "sofia", "shop", "store", "online"]);

function words(s: string) {
  return [...s.toLowerCase()]
    .map((ch) => LATIN[ch] ?? ch)
    .join("")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !COMMON.has(w));
}

/** How surely a Page belongs to the business, from its name and its site's domain (0 to 1). */
export function pageMatch(b: Pick<Biz, "name" | "websiteUrl">, pageName: string) {
  let host = "";
  try {
    host = new URL(b.websiteUrl).hostname.replace(/^www\./, "").split(".")[0];
  } catch {}
  const mine = new Set([...words(b.name), ...words(host)]);
  const theirs = words(pageName);
  if (!mine.size || !theirs.length) return 0;
  const joinedMine = [...mine].join("");
  const joinedTheirs = theirs.join("");
  // Parts of a word count only from four letters, so "box" does not match "Kickbox".
  const hits = theirs.filter((w) => mine.has(w) || (w.length >= 4 && joinedMine.includes(w))).length;
  if (joinedTheirs === joinedMine) return 1;
  if (Math.min(joinedTheirs.length, joinedMine.length) >= 4 && (joinedTheirs.includes(joinedMine) || joinedMine.includes(joinedTheirs))) return 0.9;
  return hits / theirs.length;
}

/** Makes `pageConnectionId` the business's only Page (null: none chosen yet), with its Instagram. */
export async function choosePage(b: Biz, pageConnectionId: string | null) {
  const conns = await db
    .select()
    .from(schema.connections)
    .where(and(eq(schema.connections.businessId, b.id), inArray(schema.connections.kind, ["facebook_page", "instagram"])));
  const page = conns.find((c) => c.id === pageConnectionId && c.kind === "facebook_page") ?? null;
  const on = new Set<string>();
  if (page) {
    on.add(page.id);
    for (const c of conns) if (c.kind === "instagram" && c.meta?.pageId === page.externalId) on.add(c.id);
  }
  for (const c of conns) {
    const enabled = on.has(c.id);
    if (c.enabled !== enabled) await db.update(schema.connections).set({ enabled }).where(eq(schema.connections.id, c.id));
  }
  // The plan's own network list (when the owner set one) follows the switch.
  const chosen = b.planNetworks ?? [];
  if (chosen.length) {
    const others = new Set(conns.map((c) => c.id));
    const kept = chosen.filter((id) => !others.has(id));
    await db
      .update(schema.businesses)
      .set({ planNetworks: [...kept, ...on] })
      .where(eq(schema.businesses.id, b.id));
  }
  return page;
}

/**
 * After a (re)connect: keeps a Page already chosen, or picks the only Page, or the one whose name
 * clearly matches the business; otherwise none is chosen and the owner picks one.
 */
export async function resolvePageChoice(b: Biz) {
  const pages = await db
    .select()
    .from(schema.connections)
    .where(and(eq(schema.connections.businessId, b.id), eq(schema.connections.kind, "facebook_page")));
  if (!pages.length) return { chosen: null as Conn | null, needsChoice: false };
  const on = pages.filter((p) => p.enabled);
  if (on.length === 1) return { chosen: await choosePage(b, on[0].id), needsChoice: false };
  if (pages.length === 1) return { chosen: await choosePage(b, pages[0].id), needsChoice: false };
  const ranked = pages.map((p) => ({ p, score: pageMatch(b, p.name) })).sort((x, y) => y.score - x.score);
  const [best, second] = ranked;
  if (best.score >= 0.5 && (!second || second.score < best.score)) return { chosen: await choosePage(b, best.p.id), needsChoice: false };
  await choosePage(b, null);
  return { chosen: null, needsChoice: true };
}

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;

/** The Page's (or Instagram account's) own profile picture, kept in Blob storage so it never expires. */
export async function refreshPictures(businessId: string, force = false) {
  const conns = await db
    .select()
    .from(schema.connections)
    .where(and(eq(schema.connections.businessId, businessId), inArray(schema.connections.kind, ["facebook_page", "instagram"])));
  let saved = 0;
  await Promise.all(
    conns.map(async (c) => {
      if (!force && typeof c.meta?.picture === "string") return;
      const token = decrypt(c.accessTokenEnc);
      if (!token) return;
      try {
        const fields = c.kind === "facebook_page" ? "picture.width(400).height(400){url,is_silhouette}" : "profile_picture_url";
        const r = await fetch(`${GRAPH}/${c.externalId}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(token)}`);
        const j = (await r.json()) as { picture?: { data?: { url?: string; is_silhouette?: boolean } }; profile_picture_url?: string };
        const src = c.kind === "facebook_page" ? (j.picture?.data?.is_silhouette ? undefined : j.picture?.data?.url) : j.profile_picture_url;
        if (!src) return;
        const img = await fetch(src);
        if (!img.ok) return;
        const buf = Buffer.from(await img.arrayBuffer());
        const type = img.headers.get("content-type") ?? "image/jpeg";
        const blob = await put(`avatars/${c.kind}-${c.externalId}.${type.includes("png") ? "png" : "jpg"}`, buf, { access: "public", contentType: type, addRandomSuffix: true });
        await db
          .update(schema.connections)
          .set({ meta: { ...c.meta, picture: blob.url } })
          .where(eq(schema.connections.id, c.id));
        saved++;
      } catch {
        // A missing picture only means the network's own logo is shown instead.
      }
    }),
  );
  return saved;
}
