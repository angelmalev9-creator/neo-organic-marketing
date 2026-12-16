import { NextResponse } from "next/server";
import { continueProcessing, refreshStats, runDue } from "@/lib/publisher";
import { createDueNewsletters, sendNewsletterBatches } from "@/lib/newsletter";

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
  const processing = await continueProcessing();
  const run = await runDue(new Date(), 200_000);
  const stats = Date.now() - started < 220_000 ? await refreshStats(30) : 0;
  let newsletters = { created: 0, sent: 0 };
  if (Date.now() - started < 200_000) {
    newsletters = { created: await createDueNewsletters(), sent: await sendNewsletterBatches(80) };
  }
  return NextResponse.json({ ok: true, run, processing, stats, newsletters, ms: Date.now() - started });
}

export const POST = GET;
