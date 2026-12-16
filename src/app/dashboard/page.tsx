import Link from "next/link";
import { and, asc, count, desc, eq, isNotNull, sum } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { CHANNEL_LABELS } from "@/lib/channel-labels";
import { StatusBadge } from "@/components/status-badge";
import { IconBroadcast, IconCalendar, IconCheck, IconChevron, IconFolder, IconPlay, IconSparkles, IconVideo } from "@/components/icons";
import { Card, Empty, PageHeader, Stat, btnCls, fmtDate, fmtNum } from "@/components/ui";

export default async function Overview() {
  const { business } = await requireBusiness();
  const [[items], [active], [conns], [totals], upcoming, recent] = await Promise.all([
    db.select({ n: count() }).from(schema.contentItems).where(eq(schema.contentItems.businessId, business.id)),
    db.select({ n: count() }).from(schema.contentItems).where(and(eq(schema.contentItems.businessId, business.id), eq(schema.contentItems.active, true))),
    db.select({ n: count() }).from(schema.connections).where(and(eq(schema.connections.businessId, business.id), eq(schema.connections.enabled, true))),
    db
      .select({ posts: count(), views: sum(schema.publications.views) })
      .from(schema.publications)
      .where(and(eq(schema.publications.businessId, business.id), eq(schema.publications.status, "published"))),
    db
      .select()
      .from(schema.contentItems)
      .where(and(eq(schema.contentItems.businessId, business.id), eq(schema.contentItems.active, true), isNotNull(schema.contentItems.nextRunAt)))
      .orderBy(asc(schema.contentItems.nextRunAt))
      .limit(8),
    db
      .select({ pub: schema.publications, title: schema.contentItems.title, kind: schema.connections.kind, conn: schema.connections.name })
      .from(schema.publications)
      .innerJoin(schema.contentItems, eq(schema.publications.itemId, schema.contentItems.id))
      .innerJoin(schema.connections, eq(schema.publications.connectionId, schema.connections.id))
      .where(eq(schema.publications.businessId, business.id))
      .orderBy(desc(schema.publications.createdAt))
      .limit(10),
  ]);

  const steps = [
    { done: business.analysisStatus === "done", label: "AI анализ на сайта", href: "/dashboard/business" },
    { done: conns.n > 0, label: "Свържете поне един канал", href: "/dashboard/channels" },
    { done: items.n > 0, label: "Качете видеа в папка", href: "/dashboard/content" },
    { done: active.n > 0, label: "Включете графика на видеата", href: "/dashboard/content" },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const autopilot = active.n > 0 && conns.n > 0;
  const next = upcoming[0];

  return (
    <>
      <PageHeader title={business.name} subtitle={business.websiteUrl} />

      {/* Autopilot hero */}
      <section className="relative mb-6 overflow-hidden rounded-[28px] bg-white p-7 shadow-card ring-1 ring-black/[0.04] md:p-9">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 -top-24 h-72 w-72 animate-drift-a rounded-full bg-[#cfe2ff] opacity-70 blur-[70px]" />
          <div className="absolute -bottom-28 right-40 h-64 w-64 animate-drift-b rounded-full bg-[#c9f5d6] opacity-70 blur-[70px]" />
        </div>
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <span className="relative flex h-2.5 w-2.5">
                {autopilot && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-green opacity-60" />}
                <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${autopilot ? "bg-brand-green" : "bg-subtle"}`} />
              </span>
              <span className={autopilot ? "text-success" : "text-muted"}>{autopilot ? "Автопилотът е включен" : "Автопилотът чака"}</span>
            </div>
            <h2 className="mt-3 text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink md:text-[30px]">
              {autopilot ? "Постовете излизат сами." : "Още няколко стъпки до автопилота."}
            </h2>
            <p className="mt-2 max-w-lg text-[15px] text-muted">
              {autopilot && next
                ? `Следваща публикация: „${next.title}“ · ${fmtDate(next.nextRunAt, business.timezone)}`
                : autopilot
                  ? "Всички видеа по график са публикувани."
                  : "Свържете канал, качете видеа и включете графика. После всичко става само."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Link href="/dashboard/content" className={btnCls}>
              <IconFolder size={17} /> Съдържание
            </Link>
          </div>
        </div>

        {doneCount < steps.length && (
          <div className="relative mt-8">
            <div className="flex items-center justify-between text-[13px] font-medium text-muted">
              <span>Първи стъпки</span>
              <span className="tabular-nums">
                {doneCount} от {steps.length}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#30d158] via-[#00c7be] to-[#0a84ff] transition-[width] duration-1000 ease-out-expo"
                style={{ width: `${(doneCount / steps.length) * 100}%` }}
              />
            </div>
            <ol className="mt-4 grid gap-2 sm:grid-cols-2">
              {steps.map((s) => (
                <li key={s.label}>
                  <Link
                    href={s.href}
                    className={`press group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[14px] font-medium ${
                      s.done ? "bg-success-soft/60 text-muted" : "bg-canvas text-ink hover:bg-black/[0.06]"
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                        s.done ? "bg-success text-white" : "bg-white text-transparent ring-1 ring-line-strong"
                      }`}
                    >
                      <IconCheck size={13} strokeWidth={3} />
                    </span>
                    <span className={s.done ? "line-through decoration-black/20" : ""}>{s.label}</span>
                    {!s.done && <IconChevron size={16} className="ml-auto text-subtle transition-transform duration-300 group-hover:translate-x-0.5" />}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Видеа" value={items.n} icon={<IconVideo size={17} />} />
        <Stat label="Активни по график" value={active.n} icon={<IconCalendar size={17} />} />
        <Stat label="Публикации" value={fmtNum(totals.posts)} icon={<IconBroadcast size={17} />} />
        <Stat label="Гледания" value={fmtNum(totals.views ? Number(totals.views) : 0)} icon={<IconPlay size={15} />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Следващи публикации">
          {upcoming.length ? (
            <ul className="-mx-2 space-y-1">
              {upcoming.map((i) => (
                <li key={i.id}>
                  <Link
                    href={`/dashboard/content/${i.folderId}`}
                    className="press group flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-[14px] hover:bg-canvas"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-info-soft text-info">
                        <IconCalendar size={16} />
                      </span>
                      <span className="truncate font-medium text-ink">{i.title}</span>
                    </span>
                    <span className="shrink-0 text-[13px] tabular-nums text-muted">{fmtDate(i.nextRunAt, business.timezone)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Няма видеа с включен график.</Empty>
          )}
        </Card>
        <Card title="Последни публикации">
          {recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map(({ pub, title, kind, conn }) => (
                <li key={pub.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium text-ink">{title}</div>
                    <div className="truncate text-[12px] text-muted">
                      {CHANNEL_LABELS[kind]} · {conn} · {fmtDate(pub.createdAt, business.timezone)}
                    </div>
                  </div>
                  <StatusBadge status={pub.status} url={pub.externalUrl} error={pub.error} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Още няма публикации.</Empty>
          )}
        </Card>
      </div>

      {!steps[0].done && (
        <div className="mt-6">
          <Link className={btnCls} href="/dashboard/business">
            <IconSparkles size={17} /> Пусни AI анализа
          </Link>
        </div>
      )}
    </>
  );
}
