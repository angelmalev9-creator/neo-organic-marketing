import Link from "next/link";
import { and, asc, count, desc, eq, isNotNull, sum } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { CHANNEL_LABELS } from "@/lib/channel-labels";
import { computeNextRun } from "@/lib/schedule";
import { StatusBadge } from "@/components/status-badge";
import { IconBroadcast, IconCalendar, IconCheck, IconChevron, IconFolder, IconPlay, IconSparkles, IconVideo } from "@/components/icons";
import { Card, Empty, PageHeader, Stat, btnCls, fmtDate, fmtNum } from "@/components/ui";

export default async function Overview() {
  const { business } = await requireBusiness();
  const [[items], [active], [conns], [totals], upcoming, recent, activeItems] = await Promise.all([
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
    db
      .select()
      .from(schema.contentItems)
      .where(and(eq(schema.contentItems.businessId, business.id), eq(schema.contentItems.active, true))),
  ]);

  const plan = buildPlan(activeItems, business.timezone);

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


      <PlanCard plan={plan} />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Видеа" value={items.n} icon={<IconVideo size={17} />} />
        <Stat label="Активни по график" value={active.n} icon={<IconCalendar size={17} />} />
        <Stat label="Публикации" value={fmtNum(totals.posts)} icon={<IconBroadcast size={17} />} />
        <Stat label="Гледания" value={fmtNum(totals.views ? Number(totals.views) : 0)} icon={<IconPlay size={15} />} />
      </div>

      <div className="mt-6">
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

type ActiveItem = typeof schema.contentItems.$inferSelect;
type PlanDay = { key: string; weekday: string; day: string; today: boolean; runs: { id: string; folderId: string; title: string; time: string }[] };

/** Expand each active item's schedule into the concrete runs of the next 7 days, grouped by local day. */
function buildPlan(items: ActiveItem[], tz: string): { days: PlanDay[]; total: number } {
  const now = new Date();
  const horizon = new Date(now.getTime() + 7 * 86400_000);
  const keyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  const wdFmt = new Intl.DateTimeFormat("bg-BG", { timeZone: tz, weekday: "short" });
  const dFmt = new Intl.DateTimeFormat("bg-BG", { timeZone: tz, day: "numeric", month: "short" });
  const tFmt = new Intl.DateTimeFormat("bg-BG", { timeZone: tz, hour: "2-digit", minute: "2-digit" });

  const days: PlanDay[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() + i * 86400_000);
    return { key: keyFmt.format(d), weekday: wdFmt.format(d), day: dFmt.format(d), today: i === 0, runs: [] };
  });
  const byKey = new Map(days.map((d) => [d.key, d] as [string, PlanDay]));

  const runs: { id: string; folderId: string; title: string; at: Date }[] = [];
  for (const it of items) {
    let at: Date | null = it.nextRunAt ?? computeNextRun(it, tz, now, it.lastRunAt);
    for (let guard = 0; at && at <= horizon && guard < 60; guard++) {
      runs.push({ id: it.id, folderId: it.folderId, title: it.title, at });
      at = computeNextRun(it, tz, at, at);
    }
  }
  runs.sort((a, b) => a.at.getTime() - b.at.getTime());
  let total = 0;
  for (const r of runs) {
    const day = byKey.get(keyFmt.format(r.at < now ? now : r.at));
    if (!day) continue;
    day.runs.push({ id: r.id, folderId: r.folderId, title: r.title, time: tFmt.format(r.at < now ? now : r.at) });
    total++;
  }
  return { days, total };
}

function PlanCard({ plan }: { plan: { days: PlanDay[]; total: number } }) {
  return (
    <section className="rounded-[28px] bg-white p-6 shadow-card ring-1 ring-black/[0.04] md:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] font-medium text-muted">Вашият план</div>
          <h2 className="text-[22px] font-semibold tracking-[-0.03em] text-ink">Следващите 7 дни</h2>
        </div>
        <div className="text-right">
          <div className="text-[34px] font-semibold leading-none tracking-[-0.05em] text-primary tabular-nums">{plan.total}</div>
          <div className="text-[12px] font-medium text-muted">публикации по график</div>
        </div>
      </div>
      {plan.total === 0 ? (
        <div className="mt-5">
          <Empty>
            Още няма видеа по график.{" "}
            <Link href="/dashboard/content" className="font-medium text-primary hover:underline">
              Качете видеа и включете графика
            </Link>
            , и планът се появява тук.
          </Empty>
        </div>
      ) : (
        <div className="mask-fade-x -mx-2 mt-5 overflow-x-auto px-2 pb-1 lg:mask-none">
          <div className="grid min-w-[760px] grid-cols-7 gap-2.5">
            {plan.days.map((d) => (
              <div key={d.key} className={`rounded-[18px] p-2.5 ${d.today ? "bg-info-soft/70 ring-1 ring-primary/20" : "bg-canvas"}`}>
                <div className="flex items-baseline justify-between px-1">
                  <span className={`text-[13px] font-semibold capitalize ${d.today ? "text-primary" : "text-ink"}`}>{d.today ? "Днес" : d.weekday}</span>
                  <span className="text-[11px] text-subtle">{d.day}</span>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {d.runs.slice(0, 4).map((r, i) => (
                    <li key={`${r.id}-${i}`}>
                      <Link
                        href={`/dashboard/content/${r.folderId}`}
                        className="press block rounded-xl bg-white px-2.5 py-2 shadow-[0_1px_2px_rgb(0_0_0/0.05)] ring-1 ring-black/[0.04] hover:ring-primary/30"
                      >
                        <div className="text-[11px] font-semibold tabular-nums text-primary">{r.time}</div>
                        <div className="truncate text-[12px] font-medium text-ink">{r.title}</div>
                      </Link>
                    </li>
                  ))}
                  {d.runs.length > 4 && <li className="px-1 text-[11px] font-medium text-muted">+ още {d.runs.length - 4}</li>}
                  {d.runs.length === 0 && <li className="px-1 py-2 text-center text-[12px] text-subtle">—</li>}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
