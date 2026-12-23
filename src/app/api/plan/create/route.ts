import { createMonthlyPlan } from "@/lib/plan";
import { errorText, ownedFromRequest } from "../_auth";

export const maxDuration = 300;

/** Writes the next month of posts, or (fill) posts for the free days of the coming month. */
export async function POST(request: Request) {
  const r = await ownedFromRequest(request);
  if ("error" in r) return r.error;
  try {
    const count = await createMonthlyPlan(r.business.id, { fill: r.body.fill === true });
    return Response.json({ ok: true, count });
  } catch (e) {
    return Response.json({ error: errorText(e) }, { status: 500 });
  }
}
