import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { btnDarkCls } from "@/components/ui";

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
    <main className="grid min-h-screen place-items-center bg-canvas p-6">
      <div className="w-full max-w-md animate-fade-up rounded-[28px] bg-white p-8 text-center shadow-float ring-1 ring-black/[0.05]">
        {done ? (
          <p className="text-[17px] font-medium text-ink">Отписахте се успешно. Няма да получавате повече имейли.</p>
        ) : (
          <form action={unsubscribe} className="space-y-5">
            <input type="hidden" name="token" value={token} />
            <p className="text-[17px] font-medium text-ink">Искате ли да се отпишете от бюлетина?</p>
            <button className={btnDarkCls}>Отпиши ме</button>
          </form>
        )}
      </div>
    </main>
  );
}
