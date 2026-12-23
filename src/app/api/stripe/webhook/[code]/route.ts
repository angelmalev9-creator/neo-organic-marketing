import { subscriptionOfEvent, syncSubscription, webhookCodeOk } from "@/lib/billing";

export const maxDuration = 60;

/**
 * Stripe calls this when something about a subscription changes. The message only says which one:
 * its state is always read back from Stripe with the app's own key, so nothing in the body is trusted.
 */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!webhookCodeOk((await params).code)) return new Response("not found", { status: 404 });
  const body = await request.text();
  if (body.length > 500_000) return new Response("too large", { status: 413 });
  let event: unknown;
  try {
    event = JSON.parse(body);
  } catch {
    return new Response("bad request", { status: 400 });
  }
  const id = subscriptionOfEvent(event);
  if (!id) return Response.json({ ok: true });
  try {
    const row = await syncSubscription(id);
    return Response.json({ ok: true, mine: !!row });
  } catch (e) {
    // Stripe tries again later.
    console.error("[stripe webhook]", e instanceof Error ? e.message : e);
    return new Response("try again", { status: 500 });
  }
}
