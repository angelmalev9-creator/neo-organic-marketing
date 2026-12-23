import Link from "next/link";
import type { ReactNode } from "react";
import { IconChevron, IconImage, IconPlay } from "@/components/icons";
import { panelCls } from "@/components/ui";
import type { PlanPost } from "@/lib/db/schema";
import { dayKey, postNumbers, weekKey } from "@/lib/plan-math";
import { Counts } from "./counts";

export type AgendaPost = Pick<PlanPost, "id" | "topic" | "caption" | "imageUrl" | "format" | "status" | "visualStatus" | "visualAttempts" | "results"> & { at: Date };

const STATUS: Record<string, { label: string; dot: string; text: string }> = {
  draft: { label: "Чака одобрение", dot: "bg-primary", text: "text-primary-ink" },
  approved: { label: "Одобрена", dot: "bg-success", text: "text-ink-2" },
  publishing: { label: "Публикува се", dot: "bg-success", text: "text-ink-2" },
  published: { label: "Публикувана", dot: "bg-success", text: "text-ink-2" },
  failed: { label: "Не излезе", dot: "bg-danger", text: "text-danger" },
  skipped: { label: "Махната", dot: "bg-subtle", text: "text-muted" },
};

/** The posts as an agenda: a panel a week, a row a post, the day's number on the left. */
export function Agenda({ posts, timezone, later, empty }: { posts: AgendaPost[]; timezone: string; /** Posts from this moment on get their visual with a subscription. */ later?: Date | null; empty: ReactNode }) {
  if (!posts.length) return <div className={`${panelCls} px-5 py-9 text-center text-[15px] text-muted`}>{empty}</div>;
  const weeks = new Map<string, AgendaPost[]>();
  for (const p of posts) {
    const k = weekKey(p.at, timezone);
    weeks.set(k, [...(weeks.get(k) ?? []), p]);
  }
  const now = new Date();
  const today = dayKey(now, timezone);
  const thisWeek = weekKey(now, timezone);
  const nextWeek = weekKey(new Date(now.getTime() + 7 * 86400_000), timezone);
  const title = (k: string) => {
    if (k === thisWeek) return "Тази седмица";
    if (k === nextWeek) return "Следващата седмица";
    const a = new Date(k + "T12:00:00Z");
    const f = new Intl.DateTimeFormat("bg-BG", { day: "numeric", month: "long", timeZone: "UTC" });
    return `${f.format(a)} – ${f.format(new Date(a.getTime() + 6 * 86400_000))}`;
  };
  const num = new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, day: "numeric" });
  const wd = new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, weekday: "short" });
  const time = new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  return (
    <div className="space-y-6">
      {[...weeks].map(([k, list]) => (
        <section key={k}>
          <h3 className="mb-2 text-[14px] font-medium text-muted">{title(k)}</h3>
          <ul className={`${panelCls} divide-y divide-edge`}>
            {list.map((p, i) => {
              const d = dayKey(p.at, timezone);
              const first = i === 0 || dayKey(list[i - 1].at, timezone) !== d;
              const s = STATUS[p.status] ?? STATUS.draft;
              const n = p.status === "published" ? postNumbers(p.results) : null;
              return (
                <li key={p.id}>
                  <Link href={`/dashboard/plan/${p.id}`} className={`flex items-center gap-3 py-3 pl-2 pr-3 hover:bg-canvas/60 active:bg-canvas sm:gap-4 sm:pl-3 sm:pr-4 ${p.status === "skipped" ? "opacity-55" : ""}`}>
                    <span className="w-10 shrink-0 text-center" aria-hidden={!first}>
                      {first && (
                        <>
                          <span className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-[19px] font-semibold leading-none tabular-nums tracking-[-0.02em] ${d === today ? "bg-primary text-[16px] text-on-primary" : "text-ink"}`}>{num.format(p.at)}</span>
                          <span className="block text-[12.5px] leading-tight text-muted">{wd.format(p.at)}</span>
                        </>
                      )}
                    </span>
                    <Thumb p={p} later={!!later && p.at >= later} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-[15px] font-medium leading-snug text-ink">{p.topic || p.caption.slice(0, 80)}</span>
                      <span className="mt-0.5 block text-[13.5px] text-muted">
                        {p.status === "draft" && p.at <= now ? "Датата мина" : time.format(p.at)}
                        {p.format === "video" && ", видео"}
                      </span>
                      {n ? (
                        <Counts likes={n.likes} comments={n.comments} views={n.views} known={n.measured} className="mt-1" />
                      ) : (
                        <span className={`mt-1 flex items-center gap-1.5 text-[13.5px] ${s.text}`}>
                          <span className={`h-[7px] w-[7px] rounded-full ${s.dot}`} />
                          {s.label}
                        </span>
                      )}
                    </span>
                    <IconChevron size={18} className="shrink-0 text-subtle" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Thumb({ p, later }: { p: AgendaPost; later: boolean }) {
  return (
    <span className="relative block aspect-[4/5] w-[58px] shrink-0 overflow-hidden rounded-[8px] bg-canvas sm:w-[64px]">
      {p.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-subtle" title={later ? "Визията се прави с абонамент" : p.visualStatus === "failed" && p.visualAttempts >= 3 ? "Визията не стана" : "Визията се подготвя"}>
          {p.visualStatus === "running" ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" /> : <IconImage size={19} strokeWidth={1.5} />}
        </span>
      )}
      {p.format === "video" && p.imageUrl && (
        <span className="absolute bottom-1 right-1 grid h-5 w-5 place-items-center rounded-full bg-black/65 text-white">
          <IconPlay size={9} />
        </span>
      )}
    </span>
  );
}
