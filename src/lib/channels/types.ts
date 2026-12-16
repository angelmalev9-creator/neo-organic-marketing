import type { Connection, ContentItem, Publication } from "../db/schema";

export type PublishResult = {
  status: "published" | "processing";
  externalId?: string;
  externalUrl?: string;
  meta?: Record<string, unknown>;
};

export type Stats = { views?: number | null; likes?: number | null; comments?: number | null };

export type ChannelCtx = { conn: Connection; token: string };

export interface Channel {
  publish(ctx: ChannelCtx, item: ContentItem, caption: string): Promise<PublishResult>;
  /** For two-step publishing (e.g. Instagram containers). */
  continue?(ctx: ChannelCtx, pub: Publication): Promise<PublishResult | null>;
  stats?(ctx: ChannelCtx, pub: Publication): Promise<Stats>;
}

export class ChannelError extends Error {}

export async function readJson(res: Response) {
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text.slice(0, 500) };
  }
  if (!res.ok) {
    const d = data as { error?: { message?: string } | string; errors?: string[]; description?: string } | null;
    const msg =
      (typeof d?.error === "object" ? d.error?.message : d?.error) ??
      d?.errors?.join("; ") ??
      d?.description ??
      `HTTP ${res.status}`;
    throw new ChannelError(String(msg));
  }
  return data as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}
