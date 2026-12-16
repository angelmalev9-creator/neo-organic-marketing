import "server-only";
import type { Channel } from "./types";
import { ChannelError, readJson } from "./types";

const api = (token: string, method: string) => `https://api.telegram.org/bot${token}/${method}`;

export async function telegramCheck(token: string, chatId: string) {
  const me = await readJson(await fetch(api(token, "getMe")));
  const chat = await readJson(await fetch(api(token, "getChat"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId }),
  }));
  return {
    bot: me.result?.username as string,
    title: (chat.result?.title ?? chat.result?.username ?? chatId) as string,
    username: (chat.result?.username ?? null) as string | null,
    id: String(chat.result?.id ?? chatId),
  };
}

export const telegram: Channel = {
  async publish({ conn, token }, item, caption) {
    const chatId = conn.externalId;
    const cap = caption.slice(0, 1024);
    let data: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (item.sizeBytes && item.sizeBytes <= 20 * 1024 * 1024) {
      data = await readJson(await fetch(api(token, "sendVideo"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, video: item.fileUrl, caption: cap, supports_streaming: true }),
      }));
    } else if (item.sizeBytes && item.sizeBytes <= 50 * 1024 * 1024) {
      const file = await fetch(item.fileUrl);
      if (!file.ok) throw new ChannelError(`Видеото не може да се изтегли (${file.status}).`);
      const form = new FormData();
      form.set("chat_id", chatId);
      form.set("caption", cap);
      form.set("supports_streaming", "true");
      form.set("video", new Blob([await file.arrayBuffer()], { type: item.mimeType }), item.title || "video.mp4");
      data = await readJson(await fetch(api(token, "sendVideo"), { method: "POST", body: form }));
    } else {
      // Bot API uploads are capped at 50 MB: post the caption with a link to the video.
      data = await readJson(await fetch(api(token, "sendMessage"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: `${caption}\n\n${item.fileUrl}`.slice(0, 4096) }),
      }));
    }
    const messageId = String(data.result?.message_id ?? "");
    const username = conn.meta?.username as string | undefined;
    return {
      status: "published",
      externalId: messageId,
      externalUrl: username && messageId ? `https://t.me/${username}/${messageId}` : undefined,
    };
  },
};

/** A photo post from the monthly plan: the visual with the post text. */
export async function telegramPhoto(token: string, chatId: string, photoUrl: string, caption: string, username?: string | null) {
  const data = await readJson(
    await fetch(api(token, "sendPhoto"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, photo: photoUrl, caption: caption.slice(0, 1024) }),
    }),
  );
  const id = String(data.result?.message_id ?? "");
  return { id, url: username && id ? `https://t.me/${username}/${id}` : "" };
}
