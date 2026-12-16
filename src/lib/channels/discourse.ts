import "server-only";
import { constants, generateKeyPairSync, privateDecrypt, randomBytes } from "node:crypto";
import type { Channel } from "./types";
import { ChannelError, readJson } from "./types";

export const DISCOURSE_CLIENT_ID = "neo-organic-marketing";

export function normalizeForumUrl(raw: string) {
  const u = new URL(raw.trim().startsWith("http") ? raw.trim() : `https://${raw.trim()}`);
  return `${u.protocol}//${u.host}`;
}

/** Start the User API Key flow; the forum shows the encrypted payload for the user to paste back. */
export function discourseKeyRequest(site: string, appName: string) {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
  const nonce = randomBytes(16).toString("hex");
  const u = new URL(`${site}/user-api-key/new`);
  u.searchParams.set("application_name", appName);
  u.searchParams.set("client_id", DISCOURSE_CLIENT_ID);
  u.searchParams.set("scopes", "read,write");
  u.searchParams.set("nonce", nonce);
  u.searchParams.set("public_key", publicKey);
  u.searchParams.set("padding", "oaep");
  return { url: u.toString(), nonce, privateKey };
}

export function discourseDecryptPayload(payload: string, privateKey: string, nonce: string) {
  const cleaned = decodeURIComponent(payload.trim()).replace(/\s+/g, "");
  const buf = Buffer.from(cleaned, "base64");
  const json = privateDecrypt({ key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING }, buf).toString("utf8");
  const data = JSON.parse(json) as { key: string; nonce: string };
  if (data.nonce !== nonce) throw new ChannelError("Кодът не съвпада със заявката. Опитайте отново.");
  return data.key;
}

function headers(token: string) {
  return {
    "User-Api-Key": token,
    "User-Api-Client-Id": DISCOURSE_CLIENT_ID,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

export async function discourseWhoAmI(site: string, token: string) {
  const data = await readJson(await fetch(`${site}/session/current.json`, { headers: headers(token) }));
  return data.current_user?.username as string;
}

export const discourse: Channel = {
  async publish({ conn, token }, item, caption) {
    const lines = caption.split("\n").map((l) => l.trim()).filter(Boolean);
    let title = (lines[0] && lines[0].length >= 15 ? lines[0] : item.title || lines[0] || "Видео").slice(0, 200);
    if (title.length < 15) title = `${title} | видео`;
    const body: Record<string, unknown> = { title, raw: `${caption}\n\n${item.fileUrl}` };
    const category = conn.meta?.categoryId;
    if (category) body.category = Number(category);
    const data = await readJson(await fetch(`${conn.url}/posts.json`, {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify(body),
    }));
    return {
      status: "published",
      externalId: String(data.topic_id),
      externalUrl: `${conn.url}/t/${data.topic_slug}/${data.topic_id}`,
    };
  },
  async stats({ conn, token }, pub) {
    if (!pub.externalId) return {};
    const t = await readJson(await fetch(`${conn.url}/t/${pub.externalId}.json`, { headers: headers(token) }));
    return { views: t.views ?? null, likes: t.like_count ?? null, comments: Math.max(0, (t.posts_count ?? 1) - 1) };
  },
};

/** A new topic from the monthly plan: the post text with its visual. */
export async function discourseTopic(site: string, token: string, title: string, text: string, imageUrl: string, category?: string | number | null) {
  let t = title.trim().slice(0, 200);
  if (t.length < 15) t = `${t} | ${text.split("\n")[0].slice(0, 60)}`.slice(0, 200);
  const body: Record<string, unknown> = { title: t, raw: `${text}\n\n![](${imageUrl})` };
  if (category) body.category = Number(category);
  const data = await readJson(await fetch(`${site}/posts.json`, { method: "POST", headers: headers(token), body: JSON.stringify(body) }));
  return { id: String(data.topic_id), url: `${site}/t/${data.topic_slug}/${data.topic_id}` };
}

/** The forum's categories the user can post in. */
export async function discourseCategories(site: string, token: string) {
  const data = await readJson(await fetch(`${site}/categories.json`, { headers: headers(token) }));
  return ((data.category_list?.categories ?? []) as { id: number; name: string; permission?: number | null }[])
    .filter((c) => c.permission == null || c.permission <= 2)
    .map((c) => ({ id: c.id, name: c.name }))
    .slice(0, 60);
}

/** What kind of forum a site is: Discourse can be connected; the others give apps no access to post. */
export async function detectForum(site: string): Promise<{ engine: string; name: string; discourse: boolean }> {
  try {
    const about = await fetch(`${site}/about.json`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
    if (about.ok) {
      const j = (await about.json().catch(() => null)) as { about?: { title?: string } } | null;
      if (j?.about) return { engine: "Discourse", name: j.about.title ?? new URL(site).host, discourse: true };
    }
  } catch {}
  let html = "";
  try {
    const r = await fetch(site, { headers: { "User-Agent": "Mozilla/5.0 (compatible; NeoOrganicMarketing/1.0)" }, signal: AbortSignal.timeout(10_000) });
    html = (await r.text()).slice(0, 400_000);
  } catch {
    throw new ChannelError("Сайтът не отговаря. Проверете адреса.");
  }
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? new URL(site).host).replace(/\s+/g, " ").trim().slice(0, 80);
  if (/data-discourse-setup|discourse-assets|name="generator" content="Discourse/i.test(html)) return { engine: "Discourse", name: title, discourse: true };
  const engines: [RegExp, string][] = [
    [/phpbb/i, "phpBB"],
    [/vbulletin/i, "vBulletin"],
    [/xenforo/i, "XenForo"],
    [/invision( community|power)|ips4/i, "Invision Community"],
    [/simple machines|smf_/i, "SMF"],
    [/mybb/i, "MyBB"],
    [/flarum/i, "Flarum"],
    [/nodebb/i, "NodeBB"],
    [/vanilla forums|vanillaforums/i, "Vanilla"],
    [/wp-content\/plugins\/(bbpress|wpforo)/i, "WordPress форум"],
  ];
  return { engine: engines.find(([re]) => re.test(html))?.[1] ?? "собствена система", name: title, discourse: false };
}
