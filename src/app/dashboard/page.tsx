import Link from "next/link";
import { and, asc, count, desc, eq, isNotNull, sum } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { CHANNEL_LABELS } from "@/lib/channel-labels";
import { StatusBadge } from "@/components/status-badge";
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

  return (
    <>
      <PageHeader title={business.name} subtitle={business.websiteUrl} />
      {steps.some((s) => !s.done) && (
        <Card title="Първи стъпки" className="mb-6">
          <ol className="space-y-2">
            {steps.map((s) => (
              <li key={s.label} className="flex items-center gap-3 text-sm">
                <span className={`grid h-5 w-5 place-items-center rounded-full text-xs ${s.done ? "bg-emerald-500 text-black" : "border border-white/20"}`}>
                  {s.done ? "✓" : ""}
                </span>
                <Link href={s.href} className={s.done ? "text-zinc-500 line-through" : "text-white hover:text-emerald-300"}>
                  {s.label}
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Видеа" value={items.n} />
        <Stat label="Активни по график" value={active.n} />
        <Stat label="Публикации" value={fmtNum(totals.posts)} />
        <Stat label="Гледания" value={fmtNum(totals.views ? Number(totals.views) : 0)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Следващи публикации">
          {upcoming.length ? (
            <ul className="divide-y divide-white/5 text-sm">
              {upcoming.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/dashboard/content/${i.folderId}`} className="truncate text-zinc-200 hover:text-emerald-300">
                    {i.title}
                  </Link>
                  <span className="shrink-0 text-zinc-400">{fmtDate(i.nextRunAt, business.timezone)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Няма видеа с включен график.</Empty>
          )}
        </Card>
        <Card title="Последни публикации">
          {recent.length ? (
            <ul className="divide-y divide-white/5 text-sm">
              {recent.map(({ pub, title, kind, conn }) => (
                <li key={pub.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-zinc-200">{title}</div>
                    <div className="truncate text-xs text-zinc-500">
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
          <Link className={btnCls} href="/dashboard/business">Пусни AI анализа</Link>
        </div>
      )}
    </>
  );
}

