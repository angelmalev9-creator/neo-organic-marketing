import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getUser, verifyToken } from "@/lib/auth";
import { appUrl } from "@/lib/business";
import { db, schema } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { metaAdAccounts, metaExchangeCode, metaListPages } from "@/lib/channels/meta";
import { DEFAULT_COOLDOWN } from "@/lib/channel-labels";
import { refreshPictures, resolvePageChoice } from "@/lib/page-choice";

async function upsert(businessId: string, kind: string, externalId: string, values: Partial<typeof schema.connections.$inferInsert>, onInsert: Partial<typeof schema.connections.$inferInsert> = {}) {
  const [existing] = await db
    .select({ id: schema.connections.id })
    .from(schema.connections)
    .where(and(eq(schema.connections.businessId, businessId), eq(schema.connections.kind, kind), eq(schema.connections.externalId, externalId)));
  if (existing) {
    await db.update(schema.connections).set({ ...values, lastError: null }).where(eq(schema.connections.id, existing.id));
  } else {
    await db.insert(schema.connections).values({
      businessId,
      kind,
      externalId,
      name: values.name ?? externalId,
      ...values,
      ...onInsert,
      repeatCooldownHours: DEFAULT_COOLDOWN[kind] ?? null,
    });
  }
}

export async function GET(request: Request) {
  const back = (q: string) => NextResponse.redirect(`${appUrl()}/dashboard/channels?${q}`);
  const params = new URL(request.url).searchParams;
  if (params.get("error")) return back(`error=${encodeURIComponent(params.get("error_description") ?? "Отказано")}`);
  const state = await verifyToken<{ uid: string; bid: string; k: string }>(params.get("state") ?? "");
  const user = await getUser();
  if (!state || state.k !== "meta" || !user || user.id !== state.uid) return back("error=state");
  try {
    const { token: userToken, expiresAt } = await metaExchangeCode(params.get("code") ?? "", `${appUrl()}/api/oauth/meta/callback`);
    const adAccounts = await metaAdAccounts(userToken).catch(() => []);
    const [biz] = await db.select().from(schema.businesses).where(eq(schema.businesses.id, state.bid));
    await db
      .update(schema.businesses)
      .set({
        metaUserTokenEnc: encrypt(userToken),
        metaUserTokenExpiresAt: expiresAt,
        adAccounts,
        adAccountId: biz?.adAccountId && adAccounts.some((a) => a.id === biz.adAccountId) ? biz.adAccountId : (adAccounts[0]?.id ?? null),
      })
      .where(eq(schema.businesses.id, state.bid));
    const pages = await metaListPages(userToken);
    if (!pages.length) return back(`error=${encodeURIComponent("Не са намерени Facebook страници в профила.")}`);
    // New Pages come in switched off: the business publishes to one Page, chosen below or by the owner.
    for (const p of pages) {
      await upsert(
        state.bid,
        "facebook_page",
        p.id,
        {
          name: p.name,
          url: p.link ?? `https://www.facebook.com/${p.id}`,
          accessTokenEnc: encrypt(p.access_token),
        },
        { enabled: false },
      );
      if (p.instagram_business_account?.id) {
        const ig = p.instagram_business_account;
        await upsert(
          state.bid,
          "instagram",
          ig.id,
          {
            name: ig.username ? `@${ig.username}` : `Instagram на ${p.name}`,
            url: ig.username ? `https://www.instagram.com/${ig.username}` : "",
            accessTokenEnc: encrypt(p.access_token),
            meta: { pageId: p.id },
          },
          { enabled: false },
        );
      }
    }
    await refreshPictures(state.bid, true).catch(() => 0);
    if (!biz) return back("error=state");
    const { chosen, needsChoice } = await resolvePageChoice(biz);
    if (needsChoice) return back(`choose=1&ok=${encodeURIComponent(`Свързахме ${pages.length} страници. Изберете коя е на ${biz.name}.`)}`);
    return back(`ok=${encodeURIComponent(`Публикуваме в страницата „${chosen?.name ?? ""}“${pages.length > 1 ? `. Можете да изберете друга от ${pages.length}-те страници.` : "."}`)}`);
  } catch (e) {
    return back(`error=${encodeURIComponent((e as Error).message)}`);
  }
}
