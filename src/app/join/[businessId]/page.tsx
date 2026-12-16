import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db, schema } from "@/lib/db";

async function subscribe(form: FormData) {
  "use server";
  const businessId = String(form.get("businessId"));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || form.get("consent") !== "on") return;
  const [b] = await db.select({ id: schema.businesses.id }).from(schema.businesses).where(eq(schema.businesses.id, businessId));
  if (!b) return;
  await db
    .insert(schema.contacts)
    .values({ businessId, email, name, source: "signup", unsubscribeToken: randomBytes(18).toString("base64url") })
    .onConflictDoUpdate({ target: [schema.contacts.businessId, schema.contacts.email], set: { subscribed: true } });
  const { redirect } = await import("next/navigation");
  redirect(`/join/${businessId}?ok=1`);
}

export default async function JoinPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const { businessId } = await params;
  const { ok } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(businessId)) notFound();
  const [b] = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId));
  if (!b) notFound();
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-8">
        <h1 className="text-2xl font-semibold text-white">{b.name}</h1>
        {ok ? (
          <p className="mt-4 text-emerald-300">Готово! Ще получавате нашите съвети и нови видеа по имейл.</p>
        ) : (
          <>
            <p className="mt-2 text-zinc-400">Абонирайте се за полезни съвети и нови видеа веднъж седмично.</p>
            <form action={subscribe} className="mt-6 space-y-3">
              <input type="hidden" name="businessId" value={b.id} />
              <input name="name" placeholder="Име" className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-white" />
              <input name="email" type="email" required placeholder="Имейл" className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-white" />
              <label className="flex items-start gap-2 text-sm text-zinc-400">
                <input type="checkbox" name="consent" required className="mt-1" /> Съгласен съм да получавам имейли от {b.name}. Мога да се отпиша по всяко време.
              </label>
              <button className="w-full rounded-lg bg-emerald-500 px-4 py-2 font-medium text-black">Абонирай ме</button>
            </form>
          </>
        )}
        {b.groupUrl && (
          <a href={b.groupUrl} className="mt-6 block text-center text-sm text-emerald-400">
            Влезте и в нашата Facebook група ↗
          </a>
        )}
      </div>
    </main>
  );
}
