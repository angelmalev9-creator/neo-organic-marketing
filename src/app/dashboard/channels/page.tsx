import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { deleteConnection, selectPage, updateBoost, updateConnection, updateGroup } from "@/app/actions/app";
import { pageMatch } from "@/lib/page-choice";
import { ActionForm } from "@/components/action-form";
import { NetworkLogo, networkLabel } from "@/components/network-logo";
import { IconChevron } from "@/components/icons";
import { btnGhostCls, btnPrimaryMdCls, btnPrimarySmCls, btnSmCls, Card, fmtDate, inputCls, Notice, PageHeader, panelCls, Section, selectCls, Switch } from "@/components/ui";

export default async function ChannelsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { business } = await requireBusiness();
  const sp = await searchParams;
  // Telegram and forums are no longer offered; old links of those kinds stay hidden and unused.
  const conns = (
    await db
      .select()
      .from(schema.connections)
      .where(eq(schema.connections.businessId, business.id))
      .orderBy(asc(schema.connections.kind), asc(schema.connections.createdAt))
  ).filter((c) => c.kind !== "telegram" && c.kind !== "discourse");
  const has = (k: string) => conns.some((c) => c.kind === k);
  // One account can run many Pages: the business publishes to the one chosen, with its Instagram.
  const pages = conns.filter((c) => c.kind === "facebook_page");
  const igs = conns.filter((c) => c.kind === "instagram");
  const chosen = pages.find((p) => p.enabled) ?? null;
  const chosenIg = chosen ? (igs.find((i) => i.meta?.pageId === chosen.externalId) ?? null) : null;
  const others = pages
    .filter((p) => p.id !== chosen?.id)
    .map((p) => ({ p, score: pageMatch(business, p.name) }))
    .sort((x, y) => y.score - x.score || x.p.name.localeCompare(y.p.name, "bg"))
    .map((x) => x.p);
  const suggested = others.length && pageMatch(business, others[0].name) >= 0.5 ? others[0] : null;
  const rest = conns.filter((c) => c.kind !== "facebook_page" && c.kind !== "instagram");

  const metaOn = has("facebook_page");
  return (
    <div className="max-w-[720px]">
      <PageHeader title="Канали" subtitle="Свързвате веднъж. После публикациите излизат сами." />
      {sp.ok && <Notice>{sp.ok}</Notice>}
      {sp.error && <Notice tone="red">{sp.error === "state" ? "Сесията за свързване изтече. Опитайте отново." : sp.error}</Notice>}
      {pages.length > 0 && !chosen && <Notice tone="amber">Изберете коя от страниците е на {business.name}. Планът излиза само в нея и в нейния Instagram.</Notice>}

      {(chosen || rest.length > 0) && (
        <Section title="Тук излиза планът">
          <ul className={`${panelCls} divide-y divide-edge`}>
            {chosen && <Account c={chosen} label="Facebook страница" />}
            {chosen &&
              (chosenIg ? (
                <Account c={chosenIg} label="Instagram" />
              ) : (
                <li className="flex items-center gap-3 px-4 py-3">
                  <span className="opacity-40 grayscale">
                    <NetworkLogo kind="instagram" size={40} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-medium text-ink-2">Няма Instagram</span>
                    <span className="block text-[14px] leading-snug text-muted">Вържете бизнес профил към страницата във Facebook и я свържете отново.</span>
                  </span>
                </li>
              ))}
            {rest.map((c) => (
              <Account key={c.id} c={c} label={c.kind === "youtube" ? "YouTube, само видеата" : networkLabel(c.kind)}>
                {c.kind !== "gmail" && (
                  <form action={updateConnection} className="flex">
                    <input type="hidden" name="connectionId" value={c.id} />
                    <input type="hidden" name="repeat" value={c.repeatCooldownHours == null ? "once" : "repeat"} />
                    <input type="hidden" name="cooldown" value={c.repeatCooldownHours ?? 24} />
                    {!c.enabled && <input type="hidden" name="enabled" value="on" />}
                    <Switch on={c.enabled} label={`Публикувай в ${c.name}`} />
                  </form>
                )}
              </Account>
            ))}
          </ul>
        </Section>
      )}

      {others.length > 0 && (
        <details open={!chosen} className={`${panelCls} group mb-8`}>
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[15.5px] font-medium text-ink [&::-webkit-details-marker]:hidden">
            {chosen ? "Смени страницата" : "Вашите страници"}
            <span className="flex items-center gap-2 text-[14px] font-normal text-muted">
              {others.length}
              <IconChevron size={18} className="text-subtle transition-transform group-open:rotate-90" />
            </span>
          </summary>
          <ul className="divide-y divide-edge border-t border-edge">
            {others.map((pg) => {
              const ig = igs.find((i) => i.meta?.pageId === pg.externalId);
              const tip = !chosen && pg.id === suggested?.id;
              return (
                <li key={pg.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Avatar c={pg} size={40} />
                  <span className="min-w-0 flex-1">
                    <a href={pg.url || undefined} target="_blank" rel="noreferrer" className="block truncate text-[15px] font-medium text-ink">
                      {pg.name}
                    </a>
                    <span className="block truncate text-[13.5px] text-muted">{tip ? "Името съвпада с бизнеса" : ig ? `С Instagram ${ig.name}` : "Само Facebook"}</span>
                  </span>
                  <form action={selectPage}>
                    <input type="hidden" name="connectionId" value={pg.id} />
                    <button className={tip ? btnPrimarySmCls : btnSmCls}>Избери</button>
                  </form>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <Section title={conns.length ? "Свързване" : "Свържете първия си профил"}>
        <ul className={`${panelCls} divide-y divide-edge`}>
          <Connect kinds={["facebook", "instagram"]} title="Facebook и Instagram" text="Страницата ви и бизнес профилът в Instagram към нея." href="/api/oauth/meta/start" done={metaOn} main={!metaOn} />
          <Connect kinds={["youtube"]} title="YouTube" text="Видеата от плана излизат и като Shorts." href="/api/oauth/google/start" done={has("youtube")} />
        </ul>
        {rest.some((c) => c.kind === "youtube") && (
          <div className="mt-2 flex flex-wrap gap-x-5">
            {rest
              .filter((c) => c.kind === "youtube")
              .map((c) => (
                <form key={c.id} action={deleteConnection}>
                  <input type="hidden" name="connectionId" value={c.id} />
                  <button className="press min-h-10 text-[14px] text-muted underline underline-offset-2 hover:text-danger">Откачи {c.name}</button>
                </form>
              ))}
          </div>
        )}
      </Section>

      <details className={`${panelCls} group`}>
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[15.5px] font-medium text-ink [&::-webkit-details-marker]:hidden">
          Facebook група и реклами
          <IconChevron size={18} className="shrink-0 text-subtle transition-transform group-open:rotate-90" />
        </summary>
        <div className="space-y-4 border-t border-edge p-4">
          <Card title="Вашата Facebook група">
            <p className="mb-4 text-sm text-muted">Facebook не позволява на програми да публикуват в групи. Затова видеата завършват с покана и линк към групата, а рекламите могат да водят направо в нея.</p>
            <ActionForm action={updateGroup} submit="Запази" className="space-y-3" buttonClass={btnGhostCls}>
              <input type="hidden" name="businessId" value={business.id} />
              <input name="groupUrl" defaultValue={business.groupUrl} placeholder="https://www.facebook.com/groups/…" className={inputCls} />
              <input name="ctaText" defaultValue={business.ctaText} className={inputCls} />
              <div className="flex flex-wrap items-center gap-4 text-sm text-ink-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="appendCta" defaultChecked={business.appendCta} /> добавяй поканата към всяко видео
                </label>
                <label className="flex items-center gap-2">
                  рекламите водят към
                  <select name="adLinkTarget" defaultValue={business.adLinkTarget} className={selectCls}>
                    <option value="site">сайта</option>
                    <option value="group">групата</option>
                  </select>
                </label>
              </div>
            </ActionForm>
          </Card>
          <Card title="Реклама на видеата">
            <p className="mb-4 text-sm text-muted">Всяко ново видео във Facebook страницата се пуска веднъж като реклама към хората от нишата ви. Плащате на Meta директно от рекламния си акаунт.</p>
            {business.adAccounts.length ? (
              <ActionForm action={updateBoost} submit="Запази" className="space-y-4">
                <input type="hidden" name="businessId" value={business.id} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="space-y-1 text-sm text-muted sm:col-span-3">
                    Рекламен акаунт
                    <select name="adAccountId" defaultValue={business.adAccountId ?? ""} className={`${selectCls} w-full`}>
                      {business.adAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.currency})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-sm text-muted">
                    Дневен бюджет ({business.adAccounts.find((a) => a.id === business.adAccountId)?.currency ?? ""})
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
                  Максимален разход на видео: бюджет × дни.
                  {business.metaUserTokenExpiresAt && <> Достъпът до рекламите изтича на {fmtDate(business.metaUserTokenExpiresAt, business.timezone)}.</>}
                </p>
              </ActionForm>
            ) : (
              <p className="text-sm text-subtle">Свържете Facebook. Ако имате рекламен акаунт в Meta Business, той ще се появи тук.</p>
            )}
          </Card>
        </div>
      </details>
    </div>
  );
}

function Connect({ kinds, title, text, href, done, main = false }: { kinds: string[]; title: string; text: string; href: string; done: boolean; main?: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 py-3.5">
      <span className="flex w-16 shrink-0 -space-x-2">
        {kinds.map((k) => (
          <NetworkLogo key={k} kind={k} size={36} className={kinds.length > 1 ? "ring-2 ring-white" : ""} />
        ))}
      </span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="block text-[15px] font-medium text-ink">{title}</span>
        <span className="block text-[14px] leading-snug text-muted">{text}</span>
      </span>
      <a href={href} className={`${main ? btnPrimaryMdCls : btnSmCls} max-[430px]:w-full`}>
        {done ? "Свържи отново" : "Свържи"}
      </a>
    </li>
  );
}

/** One connected account: its picture, its name, and whether it works. */
function Account({ c, label, children }: { c: Conn; label: string; children?: React.ReactNode }) {
  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <Avatar c={c} size={40} />
        <span className="min-w-0 flex-1">
          <a href={c.url || undefined} target="_blank" rel="noreferrer" className="block truncate text-[15.5px] font-medium text-ink">
            {c.name}
          </a>
          <span className="block truncate text-[14px] text-muted">{label}</span>
        </span>
        {children ?? (
          <span className={`flex shrink-0 items-center gap-1.5 text-[14px] ${c.lastError ? "text-danger" : "text-ink-2"}`}>
            <span className={`h-2 w-2 rounded-full ${c.lastError ? "bg-danger" : "bg-success"}`} />
            {c.lastError ? "Грешка" : "Работи"}
          </span>
        )}
      </div>
      {c.lastError && <p className="mt-2.5 rounded-[10px] bg-danger-soft px-3 py-2 text-[14px] leading-snug text-danger">{c.lastError}</p>}
    </li>
  );
}

type Conn = typeof schema.connections.$inferSelect;

/** The Page's or account's own picture (its real logo), with the network's mark; the mark alone if none. */
function Avatar({ c, size }: { c: Conn; size: number }) {
  const raw = c.meta?.picture;
  const pic = typeof raw === "string" ? raw : null;
  if (!pic) return <NetworkLogo kind={c.kind} size={size} />;
  const badge = Math.max(14, Math.round(size * 0.36));
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pic} alt="" width={size} height={size} className="h-full w-full rounded-full object-cover ring-1 ring-black/[0.08]" />
      <span className="absolute -bottom-0.5 -right-0.5 rounded-[6px] ring-2 ring-white">
        <NetworkLogo kind={c.kind} size={badge} />
      </span>
    </span>
  );
}
