import { NextResponse } from "next/server";
import { continueProcessing, refreshStats, runDue } from "@/lib/publisher";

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
  const stats = Date.now() - started < 240_000 ? await refreshStats(30) : 0;
  return NextResponse.json({ ok: true, run, processing, stats, ms: Date.now() - started });
}

export const POST = GET;
