import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { addTelegram, deleteConnection, updateBoost, updateConnection, updateGroup } from "@/app/actions/app";
import { CHANNEL_LABELS } from "@/lib/channel-labels";
import { ActionForm } from "@/components/action-form";
import { DiscourseConnect } from "@/components/discourse-connect";
import { Badge, Card, Empty, PageHeader, btnCls, btnDangerCls, btnGhostCls, fmtDate, inputCls } from "@/components/ui";

export default async function ChannelsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { business } = await requireBusiness();
  const sp = await searchParams;
  const conns = await db
    .select()
    .from(schema.connections)
    .where(eq(schema.connections.businessId, business.id))
    .orderBy(asc(schema.connections.kind), asc(schema.connections.createdAt));

  return (
    <>
      <PageHeader title="Канали" subtitle="Къде системата публикува автоматично. Всеки канал се свързва веднъж." />
      {sp.ok && <p className="mb-4 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">{sp.ok}</p>}
      {sp.error && <p className="mb-4 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{sp.error === "state" ? "Сесията за свързване изтече. Опитайте отново." : sp.error}</p>}

      <div className="mb-8 grid gap-4 md:grid-cols-2">
        <Card title="Facebook страница + Instagram">
          <p className="mb-4 text-sm text-zinc-400">
            Свързва всички ваши Facebook страници и Instagram бизнес профилите към тях. Видеата излизат като Reels и в двете, а Reels се показват и на хора, които още не ви следват.
          </p>
          <a href="/api/oauth/meta/start" className={btnCls}>Свържи с Facebook</a>
        </Card>
        <Card title="YouTube">
          <p className="mb-4 text-sm text-zinc-400">Качва видеата в канала ви (вертикалните до 3 минути стават Shorts).</p>
          <a href="/api/oauth/google/start" className={btnCls}>Свържи YouTube</a>
        </Card>
        <Card title="Telegram канал или група">
          <ActionForm action={addTelegram} submit="Свържи Telegram" className="space-y-3">
            <input type="hidden" name="businessId" value={business.id} />
            <p className="text-sm text-zinc-400">
              Създайте бот през @BotFather, добавете го като администратор в канала или групата и въведете данните.
            </p>
            <input name="token" placeholder="Токен на бота (123456:ABC…)" className={inputCls} required />
            <input name="chatId" placeholder="@имеНаКанала или ID на групата" className={inputCls} required />
          </ActionForm>
        </Card>
        <Card title="Форум (Discourse)">
          <p className="mb-3 text-sm text-zinc-400">Свързва вашия профил във форум, базиран на Discourse. Форумите от „Форуми и общности“ се свързват оттам.</p>
          <DiscourseConnect businessId={business.id} compact />
        </Card>
      </div>

      <Card title="Вашата Facebook група" className="mb-8">
        <p className="mb-4 text-sm text-zinc-400">
          Facebook не позволява на програми да публикуват в групи. Затова групата расте от видеата: всеки Reel, пост и видео в YouTube и Telegram завършва с покана и линк към нея, а рекламите могат да водят директно в групата.
        </p>
        <ActionForm action={updateGroup} submit="Запази" className="space-y-3" buttonClass={btnGhostCls}>
          <input type="hidden" name="businessId" value={business.id} />
          <input name="groupUrl" defaultValue={business.groupUrl} placeholder="https://www.facebook.com/groups/…" className={inputCls} />
          <input name="ctaText" defaultValue={business.ctaText} className={inputCls} />
          <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-300">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="appendCta" defaultChecked={business.appendCta} /> добавяй поканата към всеки пост
            </label>
            <label className="flex items-center gap-2">
              рекламите водят към
              <select name="adLinkTarget" defaultValue={business.adLinkTarget} className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5">
                <option value="site">сайта</option>
                <option value="group">групата</option>
              </select>
            </label>
          </div>
        </ActionForm>
      </Card>

      <Card title="Автоматично промотиране във Facebook и Instagram" className="mb-8">
        <p className="mb-4 text-sm text-zinc-400">
          Всяко ново видео във Facebook страницата се пуска веднъж като реклама към хората от вашата ниша: държава, възраст и интереси от AI анализа. Така видеата стигат до непознати хора, а не само до последователите. Плащате на Meta директно от рекламния си акаунт.
        </p>
        {business.adAccounts.length ? (
          <ActionForm action={updateBoost} submit="Запази" className="space-y-4">
            <input type="hidden" name="businessId" value={business.id} />
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-sm text-zinc-400 sm:col-span-3">
                Рекламен акаунт
                <select name="adAccountId" defaultValue={business.adAccountId ?? ""} className={inputCls}>
                  {business.adAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-sm text-zinc-400">
                Дневен бюджет на видео ({business.adAccounts.find((a) => a.id === business.adAccountId)?.currency ?? ""})
                <input name="boostDailyBudget" type="number" min={1} step={0.5} defaultValue={business.boostDailyBudget} className={inputCls} />
              </label>
              <label className="space-y-1 text-sm text-zinc-400">
                Дни
                <input name="boostDays" type="number" min={1} max={30} defaultValue={business.boostDays} className={inputCls} />
              </label>
              <label className="space-y-1 text-sm text-zinc-400">
                Държава (код)
                <input name="boostCountry" defaultValue={business.boostCountry} maxLength={2} className={inputCls} />
              </label>
              <label className="space-y-1 text-sm text-zinc-400">
                Възраст от
                <input name="boostAgeMin" type="number" min={18} max={65} defaultValue={business.boostAgeMin} className={inputCls} />
              </label>
              <label className="space-y-1 text-sm text-zinc-400">
                до
                <input name="boostAgeMax" type="number" min={18} max={65} defaultValue={business.boostAgeMax} className={inputCls} />
              </label>
            </div>
            <label className="flex items-center gap-2 font-medium text-white">
              <input type="checkbox" name="boostEnabled" defaultChecked={business.boostEnabled} className="h-4 w-4 accent-emerald-500" />
              Промотирай автоматично всяко ново видео (веднъж на видео)
            </label>
            <p className="text-xs text-zinc-500">
              Максимален разход на видео: бюджет × дни. Пример: 3 × 3 дни = 9 на видео.
              {business.metaUserTokenExpiresAt && <> Достъпът до рекламите изтича на {fmtDate(business.metaUserTokenExpiresAt, business.timezone)}; свържете Facebook отново преди това.</>}
            </p>
          </ActionForm>
        ) : (
          <p className="text-sm text-zinc-500">
            Свържете Facebook отгоре. Ако имате рекламен акаунт в Meta Business, той ще се появи тук.
          </p>
        )}
      </Card>

      <Card title="Свързани канали">
        {conns.length ? (
          <div className="divide-y divide-white/5">
            {conns.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-4 py-4">
                <div className="min-w-56 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="blue">{CHANNEL_LABELS[c.kind] ?? c.kind}</Badge>
                    {!c.enabled && <Badge>изключен</Badge>}
                  </div>
                  <a href={c.url || undefined} target="_blank" rel="noreferrer" className="mt-1 block font-medium text-white hover:text-emerald-300">
                    {c.name}
                  </a>
                  {c.lastError && <p className="mt-1 text-xs text-red-400">Последна грешка: {c.lastError}</p>}
                </div>
                {c.kind !== "gmail" && <form action={updateConnection} className="flex flex-wrap items-center gap-2 text-sm">
                  <input type="hidden" name="connectionId" value={c.id} />
                  <label className="flex items-center gap-1 text-zinc-300">
                    <input type="checkbox" name="enabled" defaultChecked={c.enabled} /> активен
                  </label>
                  <select name="repeat" defaultValue={c.repeatCooldownHours == null ? "once" : "repeat"} className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-sm">
                    <option value="once">всяко видео само веднъж</option>
                    <option value="repeat">повтаряй видеото</option>
                  </select>
                  <label className="flex items-center gap-1 text-zinc-400">
                    през поне
                    <input name="cooldown" type="number" min={0} step={1} defaultValue={c.repeatCooldownHours ?? 24} className="w-16 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5" />
                    ч
                  </label>
                  {c.kind === "discourse" && (
                    <input name="categoryId" defaultValue={String(c.meta?.categoryId ?? "")} placeholder="категория ID" className="w-28 rounded-lg border border-white/10 bg-black/30 px-2 py-1.5" />
                  )}
                  <button className="rounded-lg border border-white/15 px-3 py-1.5 text-zinc-200 hover:bg-white/5">Запази</button>
                </form>}
                <form action={deleteConnection}>
                  <input type="hidden" name="connectionId" value={c.id} />
                  <button className={btnDangerCls}>Премахни</button>
                </form>
              </div>
            ))}
          </div>
        ) : (
          <Empty>Няма свързани канали.</Empty>
        )}
        <p className="mt-4 text-xs text-zinc-500">
          „Повтаряй видеото“ позволява едно и също видео да излиза в канала многократно според графика на файла. За YouTube и форуми препоръчваме „само веднъж“, защото повторенията там се третират като спам.
        </p>
      </Card>
    </>
  );
}
