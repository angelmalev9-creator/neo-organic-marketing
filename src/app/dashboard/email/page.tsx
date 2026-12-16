import { and, count, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { appUrl, requireBusiness } from "@/lib/business";
import { deleteConnection, deleteContact, importContacts, sendNewsletterNow, updateNewsletterSettings } from "@/app/actions/app";
import { ActionForm } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Badge, Card, Empty, PageHeader, Stat, btnCls, btnDangerCls, btnGhostCls, fmtDate, inputCls } from "@/components/ui";

export const maxDuration = 300;
const DAYS = ["неделя", "понеделник", "вторник", "сряда", "четвъртък", "петък", "събота"];

export default async function EmailPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { business: b } = await requireBusiness();
  const sp = await searchParams;
  const [[gmail], [subs], [unsubs], contacts, letters] = await Promise.all([
    db.select().from(schema.connections).where(and(eq(schema.connections.businessId, b.id), eq(schema.connections.kind, "gmail"))),
    db.select({ n: count() }).from(schema.contacts).where(and(eq(schema.contacts.businessId, b.id), eq(schema.contacts.subscribed, true))),
    db.select({ n: count() }).from(schema.contacts).where(and(eq(schema.contacts.businessId, b.id), eq(schema.contacts.subscribed, false))),
    db.select().from(schema.contacts).where(eq(schema.contacts.businessId, b.id)).orderBy(desc(schema.contacts.createdAt)).limit(50),
    db.select().from(schema.newsletters).where(eq(schema.newsletters.businessId, b.id)).orderBy(desc(schema.newsletters.createdAt)).limit(12),
  ]);
  const joinUrl = `${appUrl()}/join/${b.id}`;

  return (
    <>
      <PageHeader title="Имейл бюлетин" subtitle="Всяка седмица AI пише имейл с новите видеа и съвети от нишата и го праща през вашия Gmail." />
      {sp.ok && <p className="mb-4 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">{sp.ok}</p>}
      {sp.error && <p className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{sp.error === "state" ? "Сесията изтече. Опитайте отново." : sp.error}</p>}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Абонати" value={subs.n} />
        <Stat label="Отписани" value={unsubs.n} />
        <Stat label="Изпратени бюлетини" value={letters.filter((l) => l.status !== "failed").length} />
        <Stat label="Последен" value={<span className="text-base">{fmtDate(b.lastNewsletterAt, b.timezone)}</span>} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card title="Gmail">
          {gmail ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-white">{gmail.externalId}</div>
                {gmail.lastError && <div className="text-xs text-red-400">{gmail.lastError}</div>}
              </div>
              <form action={deleteConnection}>
                <input type="hidden" name="connectionId" value={gmail.id} />
                <button className={btnDangerCls}>Откачи</button>
              </form>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-zinc-400">Имейлите излизат от вашия адрес. Лимит на Gmail: около 500 на ден (2000 с Google Workspace).</p>
              <a href="/api/oauth/google/start?purpose=gmail" className={btnCls}>Свържи Gmail</a>
            </>
          )}
        </Card>
        <Card title="График">
          <ActionForm action={updateNewsletterSettings} submit="Запази" className="space-y-4" buttonClass={btnGhostCls}>
            <input type="hidden" name="businessId" value={b.id} />
            <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-300">
              Всеки
              <select name="newsletterWeekday" defaultValue={b.newsletterWeekday} className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
                {DAYS.map((d, i) => (
                  <option key={d} value={i}>{d}</option>
                ))}
              </select>
              в
              <select name="newsletterHour" defaultValue={b.newsletterHour} className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>{h}:00</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 font-medium text-white">
              <input type="checkbox" name="newsletterEnabled" defaultChecked={b.newsletterEnabled} className="h-4 w-4 accent-emerald-500" />
              Изпращай автоматично всяка седмица
            </label>
          </ActionForm>
          <div className="mt-4 border-t border-white/5 pt-4">
            <ActionForm action={sendNewsletterNow} submit="Напиши и изпрати сега" pendingText="AI пише и изпраща…">
              <input type="hidden" name="businessId" value={b.id} />
            </ActionForm>
          </div>
        </Card>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card title="Страница за абониране">
          <p className="mb-3 text-sm text-zinc-400">Сложете този линк в описанието на страницата, групата и видеата. Хората се абонират сами.</p>
          <div className="flex items-center gap-2">
            <input readOnly value={joinUrl} className={inputCls} />
            <CopyButton text={joinUrl} />
          </div>
        </Card>
        <Card title="Добави абонати">
          <ActionForm action={importContacts} submit="Добави" className="space-y-3" buttonClass={btnGhostCls}>
            <input type="hidden" name="businessId" value={b.id} />
            <textarea name="list" rows={4} placeholder={"ivan@example.com, Иван\nmaria@example.com"} className={inputCls} />
            <label className="flex items-start gap-2 text-sm text-zinc-400">
              <input type="checkbox" name="consent" className="mt-1" /> Тези хора са се съгласили да получават имейли от нас (клиенти, абонати).
            </label>
          </ActionForm>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Бюлетини">
          {letters.length ? (
            <ul className="divide-y divide-white/5 text-sm">
              {letters.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-zinc-200">{l.subject}</div>
                    <div className="text-xs text-zinc-500">{fmtDate(l.createdAt, b.timezone)} · изпратени {l.sentCount}</div>
                    {l.error && <div className="text-xs text-red-400">{l.error}</div>}
                  </div>
                  <Badge tone={l.status === "sent" ? "green" : l.status === "failed" ? "red" : "blue"}>
                    {l.status === "sent" ? "изпратен" : l.status === "failed" ? "грешка" : "изпраща се"}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Още няма бюлетини.</Empty>
          )}
        </Card>
        <Card title="Абонати (последни 50)">
          {contacts.length ? (
            <ul className="divide-y divide-white/5 text-sm">
              {contacts.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-zinc-200">{c.email}</div>
                    <div className="text-xs text-zinc-500">{c.name || "—"} · {c.source === "signup" ? "от страницата" : "добавен"}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!c.subscribed && <Badge>отписан</Badge>}
                    <form action={deleteContact}>
                      <input type="hidden" name="contactId" value={c.id} />
                      <button className="text-xs text-zinc-500 hover:text-red-300">×</button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Няма абонати.</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
