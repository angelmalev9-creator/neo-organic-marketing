import { NextResponse } from "next/server";
import { requireBusiness, appUrl } from "@/lib/business";
import { signToken } from "@/lib/auth";
import { GMAIL_SCOPES, GOOGLE_SCOPES, googleAuthUrl } from "@/lib/channels/youtube";

export async function GET(request: Request) {
  const { user, business } = await requireBusiness();
  const purpose = new URL(request.url).searchParams.get("purpose") === "gmail" ? "gmail" : "youtube";
  const back = purpose === "gmail" ? "/dashboard/email" : "/dashboard/channels";
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET)
    return NextResponse.redirect(`${appUrl()}${back}?error=${encodeURIComponent("Липсват GOOGLE_CLIENT_ID и GOOGLE_CLIENT_SECRET в настройките.")}`);
  const state = await signToken({ uid: user.id, bid: business.id, k: "google", p: purpose }, "15m");
  return NextResponse.redirect(
    googleAuthUrl(`${appUrl()}/api/oauth/google/callback`, state, purpose === "gmail" ? GMAIL_SCOPES : GOOGLE_SCOPES),
  );
}
