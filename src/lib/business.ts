import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "./db";
import { requireUser } from "./auth";

export const BIZ_COOKIE = "nom_biz";

export async function listBusinesses(userId: string) {
  return db.select().from(schema.businesses).where(eq(schema.businesses.userId, userId)).orderBy(asc(schema.businesses.createdAt));
}

/** Current user + selected business; sends to onboarding when the user has none. */
export async function requireBusiness() {
  const user = await requireUser();
  const all = await listBusinesses(user.id);
  if (!all.length) redirect("/dashboard/new");
  const selected = (await cookies()).get(BIZ_COOKIE)?.value;
  const business = all.find((b) => b.id === selected) ?? all[0];
  return { user, business, businesses: all };
}

export async function ownedBusiness(userId: string, businessId: string) {
  const [b] = await db
    .select()
    .from(schema.businesses)
    .where(and(eq(schema.businesses.id, businessId), eq(schema.businesses.userId, userId)));
  if (!b) throw new Error("Няма достъп.");
  return b;
}

export function appUrl() {
  return (
    process.env.APP_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
  ).replace(/\/$/, "");
}
