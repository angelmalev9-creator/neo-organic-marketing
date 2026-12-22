import Link from "next/link";
import type { PlanPost } from "@/lib/db/schema";
import { localDate } from "@/lib/schedule";

const DOT: Record<string, string> = {
  draft: "bg-primary",
  approved: "bg-ink",
  publishing: "bg-ink",
  published: "bg-success",
  failed: "bg-danger",
  skipped: "bg-subtle",
};
const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

/** The plan as a calendar: every day of the coming weeks with its posts' visuals. */
export function MonthCalendar({ posts, timezone }: { posts: PlanPost[]; timezone: string }) {
  if (!posts.length) return null;
  const key = (y: number, m: number, d: number) => `${y}-${m}-${d}`;
  const byDay = new Map<string, PlanPost[]>();
  for (const p of posts) {
    const l = localDate(p.scheduledAt, timezone);
    const k = key(l.y, l.m, l.d);
    byDay.set(k, [...(byDay.get(k) ?? []), p]);
  }
  const today = localDate(new Date(), timezone);
  const first = localDate(posts[0].scheduledAt, timezone);
  const last = localDate(posts[posts.length - 1].scheduledAt, timezone);
  const from = new Date(Date.UTC(first.y, first.m, first.d));
  const todayAt = new Date(Date.UTC(today.y, today.m, today.d));
  const begin = from < todayAt ? from : todayAt;
  const monday = new Date(begin.getTime() - ((begin.getUTCDay() + 6) % 7) * 86400_000);
  const end = new Date(Date.UTC(last.y, last.m, last.d));
  const days: Date[] = [];
  for (let t = monday.getTime(); t <= end.getTime() || days.length % 7 !== 0; t += 86400_000) days.push(new Date(t));
  const month = new Intl.DateTimeFormat("bg-BG", { month: "short", timeZone: "UTC" });
  return (
    <div className="overflow-hidden rounded-[24px] bg-surface shadow-card ring-1 ring-black/[0.04]">
      <div className="grid grid-cols-7 border-b border-line bg-canvas/60">
        {DAYS.map((d) => (
          <div key={d} className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const k = key(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
          const list = byDay.get(k) ?? [];
          const isToday = k === key(today.y, today.m, today.d);
          const past = d < new Date(Date.UTC(today.y, today.m, today.d));
          return (
            <div key={i} className={`min-h-[132px] border-b border-r border-line p-2 [&:nth-child(7n)]:border-r-0 ${past ? "bg-canvas/40" : ""}`}>
              <div className="mb-1.5 flex items-center justify-between">
                <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[12px] font-semibold ${isToday ? "bg-primary text-on-primary" : past ? "text-subtle" : "text-ink-2"}`}>{d.getUTCDate()}</span>
                {d.getUTCDate() === 1 && <span className="text-[10px] font-medium uppercase text-subtle">{month.format(d)}</span>}
              </div>
              <div className="flex flex-col gap-1.5">
                {list.map((p) => (
                  <Link key={p.id} href={`/dashboard/plan/${p.id}`} className="group relative block overflow-hidden rounded-xl bg-canvas ring-1 ring-black/[0.05]" title={p.topic}>
                    <div className="aspect-[4/5]">
                      {p.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.imageUrl} alt={p.topic} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 ease-out-expo group-hover:scale-105" />
                      ) : (
                        <div className="h-full w-full animate-pulse bg-gradient-to-br from-canvas via-white to-canvas" />
                      )}
                    </div>
                    <span className={`absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${DOT[p.status] ?? "bg-subtle"}`} />
                    {p.format === "video" && <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white">▶ REEL</span>}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
