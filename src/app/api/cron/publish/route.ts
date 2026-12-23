import { NextResponse } from "next/server";
import { continueProcessing, refreshStats, runDue } from "@/lib/publisher";
import { createDueNewsletters, sendNewsletterBatches } from "@/lib/newsletter";
import { refreshSubscriptions } from "@/lib/billing";
import { continuePlanReels, extendPlans, fillVisuals, publishDuePlanPosts, refreshPlanStats } from "@/lib/plan";

export const maxDuration = 300;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization");
  const q = new URL(request.url).searchParams.get("key");
  return header === `Bearer ${secret}` || q === secret;
}

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const started = Date.now();
  // Who has paid comes before what goes out; then the monthly plan: its posts have a set time.
  const billing = await refreshSubscriptions().catch((e) => {
    console.error("[billing]", e instanceof Error ? e.message : e);
    return 0;
  });
  const plan = { published: await publishDuePlanPosts().catch(() => 0), reels: await continuePlanReels().catch(() => 0), stats: 0, extended: 0, designed: 0 };
  const processing = await continueProcessing();
  const run = await runDue(new Date(), 120_000);
  const stats = Date.now() - started < 220_000 ? await refreshStats(30) : 0;
  if (Date.now() - started < 200_000) plan.stats = await refreshPlanStats(25, 30_000).catch(() => 0);
  let newsletters = { created: 0, sent: 0 };
  if (Date.now() - started < 200_000) {
    newsletters = { created: await createDueNewsletters(), sent: await sendNewsletterBatches(80) };
  }
  if (Date.now() - started < 150_000) plan.extended = await extendPlans(1).catch(() => 0);
  plan.designed = await fillVisuals(started, 290_000);
  return NextResponse.json({ ok: true, billing, plan, run, processing, stats, newsletters, ms: Date.now() - started });
}

export const POST = GET;
