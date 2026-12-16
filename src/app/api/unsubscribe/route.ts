// RFC 8058 one-click unsubscribe target (List-Unsubscribe-Post). Mail clients POST here.
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("t");
  if (token) await db.update(schema.contacts).set({ subscribed: false }).where(eq(schema.contacts.unsubscribeToken, token));
  return NextResponse.json({ ok: true });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  return NextResponse.redirect(new URL(`/u/${url.searchParams.get("t") ?? ""}`, url.origin));
}
