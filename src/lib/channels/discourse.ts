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
