import { aiConfigured } from "@/lib/ai";
import { learn } from "@/lib/plan";
import { errorText, ownedFromRequest } from "../_auth";

export const maxDuration = 300;

/** NEO learns the business from its website and market. */
export async function POST(request: Request) {
  const r = await ownedFromRequest(request);
  if ("error" in r) return r.error;
  if (!aiConfigured()) return Response.json({ error: "GEMINI_API_KEY не е зададен." }, { status: 409 });
  try {
    await learn(r.business.id);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: errorText(e) }, { status: 500 });
  }
}
