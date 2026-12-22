import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { deleteConnection, selectPage, updateBoost, updateConnection, updateGroup } from "@/app/actions/app";
import { pageMatch } from "@/lib/page-choice";
import { ActionForm } from "@/components/action-form";
import { NetworkLogo, networkLabel } from "@/components/network-logo";
import { IconMegaphone, IconUsers } from "@/components/icons";
import { Card, Notice, PageHeader, btnCls, btnGhostCls, btnSmCls, fmtDate, inputCls, IconTitle } from "@/components/ui";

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

  return (
    <>
      <PageHeader title="Канали" subtitle="Свържете профилите си веднъж. Публикациите от плана излизат там сами, в своя час." />
      {sp.ok && (
        <div className="mb-6">
          <Notice>{sp.ok}</Notice>
        </div>
      )}
      {sp.error && (
        <div className="mb-6">
          <Notice tone="red">{sp.error === "state" ? "Сесията за свързване изтече. Опитайте отново." : sp.error}</Notice>
        </div>
      )}

      {pages.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Facebook страницата на {business.name}</h2>
          {chosen ? (
            <div className="rounded-[24px] bg-surface p-5 shadow-card ring-2 ring-primary/30 sm:p-6">
              <div className="flex items-center gap-4">
                <Avatar c={chosen} size={64} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[13px] text-muted">
                    Facebook страница
                    <span className="inline-flex shrink-0 items-center whitespace-nowrap gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary-ink">✓ Избрана</span>
                  </div>
                  <a href={chosen.url || undefined} target="_blank" rel="noreferrer" className="block truncate text-[19px] font-semibold tracking-tight text-ink hover:text-primary-ink">
                    {chosen.name}
                  </a>
                </div>
                <Status c={chosen} />
              </div>
              {chosen.lastError && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{chosen.lastError}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                {chosenIg ? (
                  <a href={chosenIg.url || undefined} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2.5 rounded-full bg-canvas py-1.5 pl-1.5 pr-3.5 hover:bg-black/[0.05]">
                    <Avatar c={chosenIg} size={30} />
                    <span className="truncate text-[13.5px] font-medium text-ink">{chosenIg.name}</span>
                    <span className="text-[12px] text-muted">Instagram</span>
                  </a>
                ) : (
                  <span className="text-[13px] text-subtle">Към тази страница няма вързан Instagram бизнес профил.</span>
                )}
                <span className="ml-auto text-[12.5px] text-muted">Планът излиза само тук.</span>
              </div>
            </div>
          ) : (
            <Notice tone="amber">
              Изберете коя от страниците е на {business.name}. Планът излиза само в избраната страница и в нейния Instagram.
            </Notice>
          )}

          {others.length > 0 && (
            <>
              <h3 className="mb-3 mt-8 text-[15px] font-semibold text-ink">
                {chosen ? "Други страници в профила ви" : "Страниците в профила ви"} <span className="font-normal text-subtle">({others.length})</span>
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {others.map((pg) => {
                  const ig = igs.find((i) => i.meta?.pageId === pg.externalId);
                  const tip = !chosen && pg.id === suggested?.id;
                  return (
                    <div key={pg.id} className={`flex flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-card ring-1 ${tip ? "ring-2 ring-primary/40" : "ring-black/[0.04]"}`}>
                      <div className="flex items-center gap-3">
                        <Avatar c={pg} size={44} />
                        <div className="min-w-0 flex-1">
                          <a href={pg.url || undefined} target="_blank" rel="noreferrer" className="block truncate text-[14.5px] font-semibold text-ink hover:text-primary-ink">
                            {pg.name}
                          </a>
                          <div className="truncate text-[12px] text-muted">{ig ? `+ Instagram ${ig.name}` : "Само Facebook"}</div>
                        </div>
                        {tip && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-semibold text-primary-ink">Предложение</span>}
                      </div>
                      <form action={selectPage}>
                        <input type="hidden" name="connectionId" value={pg.id} />
                        <button className={`press w-full rounded-full py-2 text-[13.5px] font-semibold ${tip ? "bg-primary text-on-primary hover:bg-primary-hover" : "bg-canvas text-ink hover:bg-black/[0.06]"}`}>
                          Избери
                        </button>
                      </form>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {rest.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Други канали</h2>
          <div className="stagger grid gap-4 md:grid-cols-2">
            {rest.map((c) => {
              return (
                <div key={c.id} className="flex flex-col gap-4 rounded-[22px] bg-surface p-5 shadow-card ring-1 ring-black/[0.04]">
                  <div className="flex items-center gap-4">
                    <Avatar c={c} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] text-muted">{networkLabel(c.kind)}</div>
                      <a href={c.url || undefined} target="_blank" rel="noreferrer" className="block truncate text-[16px] font-semibold text-ink hover:text-primary-ink">
                        {c.name}
                      </a>
                    </div>
                    <Status c={c} />
                  </div>
                  {c.lastError && <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">{c.lastError}</p>}
                  {c.kind !== "gmail" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                      <form action={updateConnection} className="flex flex-wrap items-center gap-2 text-sm">
                        <input type="hidden" name="connectionId" value={c.id} />
                        <input type="hidden" name="repeat" value={c.repeatCooldownHours == null ? "once" : "repeat"} />
                        <input type="hidden" name="cooldown" value={c.repeatCooldownHours ?? 24} />
                        <label className="flex items-center gap-2 text-ink-2">
                          <input type="checkbox" name="enabled" defaultChecked={c.enabled} className="accent-[var(--color-primary)]" /> публикувай тук
                        </label>
                        <button className={btnSmCls}>Запази</button>
                      </form>
                      <form action={deleteConnection}>
                        <input type="hidden" name="connectionId" value={c.id} />
                        <button className="press rounded-full px-3 py-1.5 text-xs font-medium text-subtle hover:bg-danger-soft hover:text-danger">Премахни</button>
                      </form>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">{conns.length ? "Добави още" : "Свържете първия си профил"}</h2>
      <div className="mb-10 grid gap-4 md:grid-cols-2">
        <ConnectTile kinds={["facebook", "instagram"]} title="Facebook и Instagram" text="Всички ваши Facebook страници и Instagram бизнес профилите към тях. Тук излизат публикациите от плана." done={has("facebook_page")}>
          <a href="/api/oauth/meta/start" className={btnCls}>
            {has("facebook_page") ? "Свържи отново" : "Свържи с Facebook"}
          </a>
          <p className="mt-3 text-xs text-subtle">Instagram се свързва заедно със страницата, ако е бизнес или creator профил, вързан към нея.</p>
        </ConnectTile>
        <ConnectTile kinds={["youtube"]} title="YouTube" text="Видеата от плана излизат и като YouTube Shorts в канала ви." done={has("youtube")}>
          <a href="/api/oauth/google/start" className={btnGhostCls}>
            {has("youtube") ? "Свържи отново" : "Свържи YouTube"}
          </a>
        </ConnectTile>
      </div>

      <details className="group rounded-[22px] bg-surface shadow-card ring-1 ring-black/[0.04]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-6 text-[15px] font-semibold text-ink">
          Видеа: покана към група и автоматични реклами
          <span className="text-subtle transition-transform duration-300 group-open:rotate-180">▾</span>
        </summary>
        <div className="space-y-6 px-6 pb-6">
          <Card title={<IconTitle tone="blue" icon={<IconUsers size={18} />}>Вашата Facebook група</IconTitle>}>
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
                  <select name="adLinkTarget" defaultValue={business.adLinkTarget} className="rounded-xl bg-field px-2.5 py-1.5 text-ink outline-none">
                    <option value="site">сайта</option>
                    <option value="group">групата</option>
                  </select>
                </label>
              </div>
            </ActionForm>
          </Card>
          <Card title={<IconTitle tone="amber" icon={<IconMegaphone size={18} />}>Автоматично промотиране на видеата</IconTitle>}>
            <p className="mb-4 text-sm text-muted">Всяко ново видео във Facebook страницата се пуска веднъж като реклама към хората от нишата ви. Плащате на Meta директно от рекламния си акаунт.</p>
            {business.adAccounts.length ? (
              <ActionForm action={updateBoost} submit="Запази" className="space-y-4">
                <input type="hidden" name="businessId" value={business.id} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="space-y-1 text-sm text-muted sm:col-span-3">
                    Рекламен акаунт
                    <select name="adAccountId" defaultValue={business.adAccountId ?? ""} className={inputCls}>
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
    </>
  );
}

function ConnectTile({ kinds, title, text, done, children }: { kinds: string[]; title: string; text: string; done: boolean; children: React.ReactNode }) {
  return (
    <div className="lift flex flex-col rounded-[22px] bg-surface p-6 shadow-card ring-1 ring-black/[0.04]">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex -space-x-2">
          {kinds.map((k) => (
            <NetworkLogo key={k} kind={k} size={44} className="ring-2 ring-white" />
          ))}
        </div>
        <div className="min-w-0">
          <div className="text-[17px] font-semibold tracking-tight text-ink">{title}</div>
          {done && <div className="text-[12px] font-medium text-success">✓ свързан</div>}
        </div>
      </div>
      <p className="mb-4 text-sm leading-relaxed text-muted">{text}</p>
      <div className="mt-auto">{children}</div>
    </div>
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

function Status({ c }: { c: Conn }) {
  return (
    <span className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ${c.lastError ? "bg-danger-soft text-danger" : c.enabled ? "bg-success-soft text-success" : "bg-canvas text-subtle"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${c.lastError ? "bg-danger" : c.enabled ? "bg-success" : "bg-subtle"}`} />
      {c.lastError ? "грешка" : c.enabled ? "активен" : "изключен"}
    </span>
  );
}
