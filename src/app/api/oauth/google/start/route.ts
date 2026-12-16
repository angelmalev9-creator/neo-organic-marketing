import { NextResponse } from "next/server";
import { requireBusiness, appUrl } from "@/lib/business";
import { signToken } from "@/lib/auth";
import { googleAuthUrl } from "@/lib/channels/youtube";

export async function GET() {
  const { user, business } = await requireBusiness();
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET)
    return NextResponse.redirect(`${appUrl()}/dashboard/channels?error=${encodeURIComponent("Липсват GOOGLE_CLIENT_ID и GOOGLE_CLIENT_SECRET в настройките.")}`);
  const state = await signToken({ uid: user.id, bid: business.id, k: "google" }, "15m");
  return NextResponse.redirect(googleAuthUrl(`${appUrl()}/api/oauth/google/callback`, state));
}
