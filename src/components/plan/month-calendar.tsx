import Link from "next/link";
import { IconImage, IconPlay } from "@/components/icons";
import { panelCls } from "@/components/ui";
import type { PlanPost } from "@/lib/db/schema";
import { localDate } from "@/lib/schedule";

const DOT: Record<string, string> = { draft: "bg-primary", approved: "bg-success", publishing: "bg-success", published: "bg-success", failed: "bg-danger", skipped: "bg-subtle" };
const NAME: Record<string, string> = { draft: "Чака одобрение", approved: "Одобрена", publishing: "Публикува се", published: "Публикувана", failed: "Не излезе", skipped: "Махната" };
const DAYS = ["понеделник", "вторник", "сряда", "четвъртък", "петък", "събота", "неделя"];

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
  const last = localDate(posts[posts.length - 1].scheduledAt, timezone);
  const todayAt = new Date(Date.UTC(today.y, today.m, today.d));
  // From the week before this one: what just went out, and everything ahead.
  const monday = new Date(todayAt.getTime() - ((todayAt.getUTCDay() + 6) % 7) * 86400_000 - 7 * 86400_000);
  const end = new Date(Date.UTC(last.y, last.m, last.d));
  const days: Date[] = [];
  for (let t = monday.getTime(); t <= end.getTime() || days.length % 7 !== 0 || days.length < 28; t += 86400_000) days.push(new Date(t));
  const month = new Intl.DateTimeFormat("bg-BG", { month: "long", timeZone: "UTC" });
  return (
    <div className={panelCls}>
      <div className="grid grid-cols-7 border-b border-edge">
        {DAYS.map((d) => (
          <div key={d} className="truncate px-2.5 py-2 text-[12.5px] text-muted">
            <span className="hidden lg:inline">{d}</span>
            <span className="lg:hidden">{d.slice(0, 2)}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const k = key(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
          const list = byDay.get(k) ?? [];
          const isToday = k === key(today.y, today.m, today.d);
          const past = d < todayAt;
          return (
            <div key={i} className={`min-h-[104px] border-b border-r border-edge p-2 [&:nth-child(7n)]:border-r-0 ${past ? "bg-canvas/50" : ""}`}>
              <div className="mb-1.5 flex h-6 items-center gap-1.5">
                <span className={`text-[13.5px] tabular-nums ${isToday ? "grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1 font-semibold text-on-primary" : past ? "text-subtle" : "font-medium text-ink"}`}>{d.getUTCDate()}</span>
                {(i === 0 || d.getUTCDate() === 1) && <span className="truncate text-[12.5px] text-muted">{month.format(d)}</span>}
              </div>
              <div className="flex flex-col gap-1.5">
                {list.map((p) => (
                  <Link key={p.id} href={`/dashboard/plan/${p.id}`} className={`relative block overflow-hidden rounded-[8px] bg-canvas outline-offset-2 hover:opacity-90 ${p.status === "skipped" ? "opacity-45" : ""}`} title={`${p.topic}. ${NAME[p.status] ?? ""}`}>
                    <span className="block aspect-[4/5]">
                      {p.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.imageUrl} alt={p.topic} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <span className="grid h-full place-items-center text-subtle">{p.visualStatus === "running" ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" /> : <IconImage size={22} strokeWidth={1.5} />}</span>
                      )}
                    </span>
                    <span className={`absolute right-1.5 top-1.5 h-[10px] w-[10px] rounded-full ring-2 ring-white ${DOT[p.status] ?? "bg-subtle"}`} />
                    {p.format === "video" && p.imageUrl && (
                      <span className="absolute bottom-1.5 right-1.5 grid h-5 w-5 place-items-center rounded-full bg-black/65 text-white">
                        <IconPlay size={9} />
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 px-3 py-2.5 text-[13px] text-muted">
        {(
          [
            ["bg-primary", "Чака одобрение"],
            ["bg-success", "Одобрена или публикувана"],
          ] as const
        ).map(([dot, label]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${dot}`} /> {label}
          </span>
        ))}
      </div>
    </div>
  );
}
