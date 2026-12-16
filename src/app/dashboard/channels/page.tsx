import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { addTelegram, deleteConnection, updateBoost, updateConnection, updateGroup } from "@/app/actions/app";
import { CHANNEL_LABELS } from "@/lib/channel-labels";
import { ActionForm } from "@/components/action-form";
import { DiscourseConnect } from "@/components/discourse-connect";
import { IconBroadcast, IconMegaphone, IconReel, IconSend, IconUsers, IconVideo } from "@/components/icons";
import { Badge, Card, Empty, Notice, PageHeader, btnSmCls, btnCls, btnDangerCls, btnGhostCls, fmtDate, inputCls, IconTitle } from "@/components/ui";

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
      {sp.ok && <Notice>{sp.ok}</Notice>}
      {sp.error && <Notice tone="red">{sp.error === "state" ? "Сесията за свързване изтече. Опитайте отново." : sp.error}</Notice>}

      <div className="mb-8 grid gap-4 md:grid-cols-2">
        <Card title={<IconTitle tone="pink" icon={<IconReel size={18} />}>Facebook страница + Instagram</IconTitle>}>
          <p className="mb-4 text-sm text-muted">
            Свързва всички ваши Facebook страници и Instagram бизнес профилите към тях. Видеата излизат като Reels и в двете, а Reels се показват и на хора, които още не ви следват.
          </p>
          <a href="/api/oauth/meta/start" className={btnCls}>Свържи с Facebook</a>
        </Card>
        <Card title={<IconTitle tone="red" icon={<IconVideo size={18} />}>YouTube</IconTitle>}>
          <p className="mb-4 text-sm text-muted">Качва видеата в канала ви (вертикалните до 3 минути стават Shorts).</p>
          <a href="/api/oauth/google/start" className={btnCls}>Свържи YouTube</a>
        </Card>
        <Card title={<IconTitle tone="blue" icon={<IconSend size={18} />}>Telegram канал или група</IconTitle>}>
          <ActionForm action={addTelegram} submit="Свържи Telegram" className="space-y-3">
            <input type="hidden" name="businessId" value={business.id} />
            <p className="text-sm text-muted">
              Създайте бот през @BotFather, добавете го като администратор в канала или групата и въведете данните.
            </p>
            <input name="token" placeholder="Токен на бота (123456:ABC…)" className={inputCls} required />
            <input name="chatId" placeholder="@имеНаКанала или ID на групата" className={inputCls} required />
          </ActionForm>
        </Card>
        <Card title={<IconTitle tone="green" icon={<IconUsers size={18} />}>Форум (Discourse)</IconTitle>}>
          <p className="mb-3 text-sm text-muted">Свързва вашия профил във форум, базиран на Discourse. Форумите от „Форуми и общности“ се свързват оттам.</p>
          <DiscourseConnect businessId={business.id} compact />
        </Card>
      </div>

      <Card title={<IconTitle tone="blue" icon={<IconUsers size={18} />}>Вашата Facebook група</IconTitle>} className="mb-8">
        <p className="mb-4 text-sm text-muted">
          Facebook не позволява на програми да публикуват в групи. Затова групата расте от видеата: всеки Reel, пост и видео в YouTube и Telegram завършва с покана и линк към нея, а рекламите могат да водят директно в групата.
        </p>
        <ActionForm action={updateGroup} submit="Запази" className="space-y-3" buttonClass={btnGhostCls}>
          <input type="hidden" name="businessId" value={business.id} />
          <input name="groupUrl" defaultValue={business.groupUrl} placeholder="https://www.facebook.com/groups/…" className={inputCls} />
          <input name="ctaText" defaultValue={business.ctaText} className={inputCls} />
          <div className="flex flex-wrap items-center gap-4 text-sm text-ink-2">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="appendCta" defaultChecked={business.appendCta} /> добавяй поканата към всеки пост
            </label>
            <label className="flex items-center gap-2">
              рекламите водят към
              <select name="adLinkTarget" defaultValue={business.adLinkTarget} className="rounded-xl bg-field px-2.5 py-1.5 text-ink outline-none transition focus:bg-white focus:ring-4 focus:ring-primary/15">
                <option value="site">сайта</option>
                <option value="group">групата</option>
              </select>
            </label>
          </div>
        </ActionForm>
      </Card>

      <Card title={<IconTitle tone="amber" icon={<IconMegaphone size={18} />}>Автоматично промотиране във Facebook и Instagram</IconTitle>} className="mb-8">
        <p className="mb-4 text-sm text-muted">
          Всяко ново видео във Facebook страницата се пуска веднъж като реклама към хората от вашата ниша: държава, възраст и интереси от AI анализа. Така видеата стигат до непознати хора, а не само до последователите. Плащате на Meta директно от рекламния си акаунт.
        </p>
        {business.adAccounts.length ? (
          <ActionForm action={updateBoost} submit="Запази" className="space-y-4">
            <input type="hidden" name="businessId" value={business.id} />
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-sm text-muted sm:col-span-3">
                Рекламен акаунт
                <select name="adAccountId" defaultValue={business.adAccountId ?? ""} className={inputCls}>
                  {business.adAccounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-sm text-muted">
                Дневен бюджет на видео ({business.adAccounts.find((a) => a.id === business.adAccountId)?.currency ?? ""})
                <input name="boostDailyBudget" type="number" min={1} step={0.5} defaultValue={business.boostDailyBudget} className={inputCls} />
              </label>
              <label className="space-y-1 text-sm text-muted">
                Дни
                <input name="boostDays" type="number" min={1} max={30} defaultValue={business.boostDays} className={inputCls} />
              </label>
              <label className="space-y-1 text-sm text-muted">
                Държава (код)
                <input name="boostCountry" defaultValue={business.boostCountry} maxLength={2} className={inputCls} />
              </label>
              <label className="space-y-1 text-sm text-muted">
                Възраст от
                <input name="boostAgeMin" type="number" min={18} max={65} defaultValue={business.boostAgeMin} className={inputCls} />
              </label>
              <label className="space-y-1 text-sm text-muted">
                до
                <input name="boostAgeMax" type="number" min={18} max={65} defaultValue={business.boostAgeMax} className={inputCls} />
              </label>
            </div>
            <label className="flex items-center gap-2 font-medium text-ink">
              <input type="checkbox" name="boostEnabled" defaultChecked={business.boostEnabled} className="h-4 w-4 accent-primary" />
              Промотирай автоматично всяко ново видео (веднъж на видео)
            </label>
            <p className="text-xs text-subtle">
              Максимален разход на видео: бюджет × дни. Пример: 3 × 3 дни = 9 на видео.
              {business.metaUserTokenExpiresAt && <> Достъпът до рекламите изтича на {fmtDate(business.metaUserTokenExpiresAt, business.timezone)}; свържете Facebook отново преди това.</>}
            </p>
          </ActionForm>
        ) : (
          <p className="text-sm text-subtle">
            Свържете Facebook отгоре. Ако имате рекламен акаунт в Meta Business, той ще се появи тук.
          </p>
        )}
      </Card>

      <Card title={<IconTitle tone="gray" icon={<IconBroadcast size={18} />}>Свързани канали</IconTitle>}>
        {conns.length ? (
          <div className="divide-y divide-line">
            {conns.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-4 py-4">
                <div className="min-w-56 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="blue">{CHANNEL_LABELS[c.kind] ?? c.kind}</Badge>
                    {!c.enabled && <Badge>изключен</Badge>}
                  </div>
                  <a href={c.url || undefined} target="_blank" rel="noreferrer" className="mt-1 block font-medium text-ink hover:text-primary">
                    {c.name}
                  </a>
                  {c.lastError && <p className="mt-1 text-xs text-danger">Последна грешка: {c.lastError}</p>}
                </div>
                {c.kind !== "gmail" && <form action={updateConnection} className="flex flex-wrap items-center gap-2 text-sm">
                  <input type="hidden" name="connectionId" value={c.id} />
                  <label className="flex items-center gap-1 text-ink-2">
                    <input type="checkbox" name="enabled" defaultChecked={c.enabled} /> активен
                  </label>
                  <select name="repeat" defaultValue={c.repeatCooldownHours == null ? "once" : "repeat"} className="rounded-xl bg-field px-2.5 py-1.5 text-ink outline-none transition focus:bg-white focus:ring-4 focus:ring-primary/15 text-sm">
                    <option value="once">всяко видео само веднъж</option>
                    <option value="repeat">повтаряй видеото</option>
                  </select>
                  <label className="flex items-center gap-1 text-muted">
                    през поне
                    <input name="cooldown" type="number" min={0} step={1} defaultValue={c.repeatCooldownHours ?? 24} className="w-16 rounded-xl bg-field px-2.5 py-1.5 text-ink outline-none transition focus:bg-white focus:ring-4 focus:ring-primary/15" />
                    ч
                  </label>
                  {c.kind === "discourse" && (
                    <input name="categoryId" defaultValue={String(c.meta?.categoryId ?? "")} placeholder="категория ID" className="w-28 rounded-xl bg-field px-2.5 py-1.5 text-ink outline-none transition focus:bg-white focus:ring-4 focus:ring-primary/15" />
                  )}
                  <button className={btnSmCls}>Запази</button>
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
        <p className="mt-4 text-xs text-subtle">
          „Повтаряй видеото“ позволява едно и също видео да излиза в канала многократно според графика на файла. За YouTube и форуми препоръчваме „само веднъж“, защото повторенията там се третират като спам.
        </p>
      </Card>
    </>
  );
}
