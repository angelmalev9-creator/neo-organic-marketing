import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getUser, verifyToken } from "@/lib/auth";
import { appUrl } from "@/lib/business";
import { db, schema } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { googleToken, youtubeChannels } from "@/lib/channels/youtube";
import { gmailAddress } from "@/lib/gmail";
import { DEFAULT_COOLDOWN } from "@/lib/channel-labels";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = await verifyToken<{ uid: string; bid: string; k: string; p?: string }>(params.get("state") ?? "");
  const page = state?.p === "gmail" ? "/dashboard/email" : "/dashboard/channels";
  const back = (q: string) => NextResponse.redirect(`${appUrl()}${page}?${q}`);
  if (params.get("error")) return back(`error=${encodeURIComponent(params.get("error") ?? "Отказано")}`);
  const user = await getUser();
  if (!state || state.k !== "google" || !user || user.id !== state.uid) return back("error=state");
  try {
    const t = await googleToken({
      grant_type: "authorization_code",
      code: params.get("code") ?? "",
      redirect_uri: `${appUrl()}/api/oauth/google/callback`,
    });
    if (state.p === "gmail") {
      const email = await gmailAddress(t.access_token);
      const values = {
        name: email,
        url: `mailto:${email}`,
        accessTokenEnc: encrypt(t.access_token),
        refreshTokenEnc: t.refresh_token ? encrypt(t.refresh_token) : undefined,
        tokenExpiresAt: new Date(Date.now() + t.expires_in * 1000),
        lastError: null,
      };
      const [existing] = await db
        .select({ id: schema.connections.id })
        .from(schema.connections)
        .where(and(eq(schema.connections.businessId, state.bid), eq(schema.connections.kind, "gmail")));
      if (existing) await db.update(schema.connections).set({ ...values, externalId: email }).where(eq(schema.connections.id, existing.id));
      else await db.insert(schema.connections).values({ businessId: state.bid, kind: "gmail", externalId: email, ...values });
      return back(`ok=${encodeURIComponent(`Свързан Gmail: ${email}`)}`);
    }
    const channels = await youtubeChannels(t.access_token);
    if (!channels.length) return back(`error=${encodeURIComponent("Профилът няма YouTube канал.")}`);
    for (const ch of channels) {
      const values = {
        name: ch.snippet.title,
        url: ch.snippet.customUrl ? `https://www.youtube.com/${ch.snippet.customUrl}` : `https://www.youtube.com/channel/${ch.id}`,
        accessTokenEnc: encrypt(t.access_token),
        refreshTokenEnc: t.refresh_token ? encrypt(t.refresh_token) : undefined,
        tokenExpiresAt: new Date(Date.now() + t.expires_in * 1000),
        lastError: null,
      };
      const [existing] = await db
        .select({ id: schema.connections.id })
        .from(schema.connections)
        .where(and(eq(schema.connections.businessId, state.bid), eq(schema.connections.kind, "youtube"), eq(schema.connections.externalId, ch.id)));
      if (existing) await db.update(schema.connections).set(values).where(eq(schema.connections.id, existing.id));
      else
        await db.insert(schema.connections).values({
          businessId: state.bid,
          kind: "youtube",
          externalId: ch.id,
          ...values,
          repeatCooldownHours: DEFAULT_COOLDOWN.youtube,
        });
    }
    return back(`ok=${encodeURIComponent(`Свързан YouTube: ${channels.map((c) => c.snippet.title).join(", ")}`)}`);
  } catch (e) {
    return back(`error=${encodeURIComponent((e as Error).message)}`);
  }
}
