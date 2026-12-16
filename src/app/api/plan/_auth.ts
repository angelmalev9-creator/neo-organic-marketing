import "server-only";
import { getUser } from "@/lib/auth";
import { ownedBusiness } from "@/lib/business";

export async function ownedFromRequest(request: Request) {
  const user = await getUser();
  if (!user) return { error: Response.json({ error: "Не сте влезли." }, { status: 401 }) } as const;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const business = await ownedBusiness(user.id, String(body.businessId ?? ""));
    return { business, body } as const;
  } catch {
    return { error: Response.json({ error: "Няма достъп." }, { status: 403 }) } as const;
  }
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
