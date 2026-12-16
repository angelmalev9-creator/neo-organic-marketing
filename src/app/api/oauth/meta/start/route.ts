import { NextResponse } from "next/server";
import { requireBusiness, appUrl } from "@/lib/business";
import { signToken } from "@/lib/auth";
import { metaAuthUrl } from "@/lib/channels/meta";

export async function GET() {
  const { user, business } = await requireBusiness();
  if (!process.env.META_APP_ID || !process.env.META_APP_SECRET)
    return NextResponse.redirect(`${appUrl()}/dashboard/channels?error=${encodeURIComponent("Липсват META_APP_ID и META_APP_SECRET в настройките.")}`);
  const state = await signToken({ uid: user.id, bid: business.id, k: "meta" }, "15m");
  return NextResponse.redirect(metaAuthUrl(`${appUrl()}/api/oauth/meta/callback`, state));
}
