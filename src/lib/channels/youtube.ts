import "server-only";
import type { Channel } from "./types";
import { ChannelError, readJson } from "./types";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
].join(" ");

export const GMAIL_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.send"].join(" ");

export function googleAuthUrl(redirectUri: string, state: string, scope = GOOGLE_SCOPES) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID ?? "");
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", scope);
  u.searchParams.set("access_type", "offline");
  u.searchParams.set("prompt", "consent");
  u.searchParams.set("state", state);
  return u.toString();
}

export async function googleToken(params: Record<string, string>) {
  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    ...params,
  });
  const data = await readJson(await fetch("https://oauth2.googleapis.com/token", { method: "POST", body }));
  return data as { access_token: string; refresh_token?: string; expires_in: number };
}

export async function youtubeChannels(accessToken: string) {
  const data = await readJson(
    await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  );
  return (data.items ?? []) as { id: string; snippet: { title: string; customUrl?: string } }[];
}

export const youtube: Channel = {
  async publish({ token }, item, caption) {
    const lines = caption.split("\n").filter(Boolean);
    const title = (item.title || lines[0] || "Video").slice(0, 95);
    const init = await fetch(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": item.mimeType || "video/mp4",
          ...(item.sizeBytes ? { "X-Upload-Content-Length": String(item.sizeBytes) } : {}),
        },
        body: JSON.stringify({
          snippet: { title, description: caption.slice(0, 4900), categoryId: "22" },
          status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
        }),
      },
    );
    if (!init.ok) await readJson(init);
    const location = init.headers.get("location");
    if (!location) throw new ChannelError("YouTube не върна адрес за качване.");
    const file = await fetch(item.fileUrl);
    if (!file.ok) throw new ChannelError(`Видеото не може да се изтегли (${file.status}).`);
    const bytes = Buffer.from(await file.arrayBuffer());
    const up = await fetch(location, {
      method: "PUT",
      headers: { "Content-Type": item.mimeType || "video/mp4", "Content-Length": String(bytes.length) },
      body: bytes,
    });
    const data = await readJson(up);
    return { status: "published", externalId: data.id, externalUrl: `https://www.youtube.com/watch?v=${data.id}` };
  },
  async stats({ token }, pub) {
    if (!pub.externalId) return {};
    const data = await readJson(
      await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${pub.externalId}`, {
        headers: { Authorization: `Bearer ${token}` },
      }),
    );
    const s = data.items?.[0]?.statistics ?? {};
    return {
      views: s.viewCount != null ? Number(s.viewCount) : null,
      likes: s.likeCount != null ? Number(s.likeCount) : null,
      comments: s.commentCount != null ? Number(s.commentCount) : null,
    };
  },
};
