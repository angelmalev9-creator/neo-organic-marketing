import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

async function unsubscribe(form: FormData) {
  "use server";
  await db.update(schema.contacts).set({ subscribed: false }).where(eq(schema.contacts.unsubscribeToken, String(form.get("token"))));
  const { redirect } = await import("next/navigation");
  redirect(`/u/${String(form.get("token"))}?done=1`);
}

export default async function UnsubscribePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string }> }) {
  const { token } = await params;
  const { done } = await searchParams;
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
        {done ? (
          <p className="text-white">Отписахте се успешно. Няма да получавате повече имейли.</p>
        ) : (
          <form action={unsubscribe} className="space-y-4">
            <input type="hidden" name="token" value={token} />
            <p className="text-white">Искате ли да се отпишете от бюлетина?</p>
            <button className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-black">Отпиши ме</button>
          </form>
        )}
      </div>
    </main>
  );
}
