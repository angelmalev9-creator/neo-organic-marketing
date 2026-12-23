import Link from "next/link";
import { similarPost } from "@/app/actions/plan";
import { ActionForm } from "@/components/action-form";
import { IconPlay } from "@/components/icons";
import { btnGhostCls, panelCls, Section } from "@/components/ui";
import type { PlanPost } from "@/lib/db/schema";
import { byReaction, lessons, postNumbers, reaction, sumNumbers, weekKey } from "@/lib/plan-math";
import { Counts } from "./counts";
import { SinceLast } from "./since-last";

export type PublishedPost = Pick<PlanPost, "id" | "topic" | "caption" | "imageUrl" | "format" | "results" | "publishedAt">;

const MEASURED_FOR_LESSONS = 5;
const WEEKS = 8;

/** What the plan brought: real numbers from the networks, the strongest post, and every post with its own. */
export function PlanResults({ businessId, timezone, posts }: { businessId: string; timezone: string; posts: PublishedPost[] }) {
  const list = posts.filter((p) => p.publishedAt).map((p) => ({ ...p, numbers: postNumbers(p.results) }));
  if (!list.length) return null;
  const recent = list.filter((p) => p.publishedAt!.getTime() > Date.now() - 30 * 86400_000);
  const totals = sumNumbers(recent.map((p) => p.numbers));
  const all = sumNumbers(list.map((p) => p.numbers));
  const measured = list.filter((p) => p.numbers.measured);
  const [best] = [...(recent.some((p) => p.numbers.measured) ? recent : list)].filter((p) => p.numbers.measured && (reaction(p.numbers) > 0 || p.numbers.views > 0)).sort((a, b) => byReaction(a.numbers, b.numbers));
  const learning = lessons(list).best;
  const left = MEASURED_FOR_LESSONS - measured.length;

  // Likes and comments a week, the last eight weeks.
  const weeks = Array.from({ length: WEEKS }, (_, i) => weekKey(new Date(Date.now() - (WEEKS - 1 - i) * 7 * 86400_000), timezone));
  const perWeek = weeks.map((k) => list.filter((p) => weekKey(p.publishedAt!, timezone) === k).reduce((n, p) => n + p.numbers.likes + p.numbers.comments, 0));
  const top = Math.max(1, ...perWeek);
  const day = new Intl.DateTimeFormat("bg-BG", { day: "numeric", month: "numeric", timeZone: "UTC" });
  const date = new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, day: "numeric", month: "long" });
  const f = (n: number) => n.toLocaleString("bg-BG");

  return (
    <>
      <SinceLast businessId={businessId} totals={{ likes: all.likes, comments: all.comments, views: all.views }} />
      <Section title="Последните 30 дни" hint={recent.length === 1 ? "1 публикация" : `${recent.length} публикации`}>
        <div className={panelCls}>
          <dl className="grid grid-cols-3 divide-x divide-edge">
            {(
              [
                ["Харесвания", totals.likes, totals.measured],
                ["Коментари", totals.comments, totals.measured],
                ["Гледания", totals.views, totals.measured && totals.views > 0],
              ] as const
            ).map(([label, value, known]) => (
              <div key={label} className="px-3 py-3.5 sm:px-5 sm:py-4">
                <dt className="text-[13.5px] text-muted">{label}</dt>
                <dd className="mt-0.5 text-[24px] font-semibold tracking-[-0.02em] text-ink sm:text-[28px]">{known ? f(value) : <span className="text-subtle">–</span>}</dd>
              </div>
            ))}
          </dl>
          {measured.length > 1 && (
            <figure className="border-t border-edge px-3 pb-3 pt-4 sm:px-5">
              <figcaption className="mb-3 text-[13.5px] text-muted">Харесвания и коментари по седмици</figcaption>
              <div className="grid h-[112px] grid-cols-8 items-end gap-1.5 sm:gap-3">
                {perWeek.map((n, i) => (
                  <div key={weeks[i]} className="flex h-full min-w-0 flex-col items-center justify-end gap-1">
                    <span className="text-[12.5px] tabular-nums text-ink-2">{n > 0 ? f(n) : ""}</span>
                    <span className={`w-full max-w-[44px] rounded-t-[4px] ${n > 0 ? (i === WEEKS - 1 ? "bg-primary" : "bg-ink/80") : "bg-black/10"}`} style={{ height: n > 0 ? `${Math.max(4, (n / top) * 82)}px` : "2px" }} />
                  </div>
                ))}
              </div>
              <div className="mt-1.5 grid grid-cols-8 gap-1.5 text-center text-[12px] tabular-nums text-muted sm:gap-3">
                {weeks.map((k) => (
                  <span key={k}>{day.format(new Date(k + "T12:00:00Z"))}</span>
                ))}
              </div>
            </figure>
          )}
        </div>
      </Section>

      {best && (
        <Section title="Най-силната публикация">
          <div className={`${panelCls} flex gap-4 p-4`}>
            <Link href={`/dashboard/plan/${best.id}`} className="block w-[104px] shrink-0 sm:w-[132px]">
              <Thumb post={best} />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col items-start">
              <Link href={`/dashboard/plan/${best.id}`} className="line-clamp-3 text-[16.5px] font-semibold leading-snug tracking-[-0.01em] text-ink">
                {best.topic || best.caption.slice(0, 80)}
              </Link>
              <span className="mt-1 text-[14px] text-muted">{date.format(best.publishedAt!)}</span>
              <Counts likes={best.numbers.likes} comments={best.numbers.comments} views={best.numbers.views} className="mt-1.5" />
              <ActionForm action={similarPost} submit="Направи подобна" pendingText="Пише се…" className="mt-auto pt-3" buttonClass={btnGhostCls}>
                <input type="hidden" name="id" value={best.id} />
              </ActionForm>
            </div>
          </div>
          <p className="mt-2.5 text-[14px] leading-relaxed text-muted">
            {learning.length
              ? `Следващият месец тръгва от това, което работи при вас: ${learning.map((p) => `„${p.topic}“`).join(", ")}.`
              : left > 0
                ? `След още ${left === 1 ? "една публикация" : `${left} публикации`} с резултати следващият месец ще се пише според това, което харесват вашите хора.`
                : "Щом някоя публикация се откъсне напред, следващият месец тръгва от нея."}
          </p>
        </Section>
      )}

      <Section title="Всички публикувани" hint={`${list.length} общо`}>
        <ul className={`${panelCls} divide-y divide-edge`}>
          {list.slice(0, 60).map((p) => (
            <li key={p.id}>
              <Link href={`/dashboard/plan/${p.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-canvas/60 active:bg-canvas sm:px-4">
                <span className="w-[46px] shrink-0">
                  <Thumb post={p} small />
                </span>
                <span className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-6">
                  <span className="block min-w-0 sm:flex-1">
                    <span className="line-clamp-1 text-[15px] font-medium text-ink">{p.topic || p.caption.slice(0, 80)}</span>
                    <span className="block text-[13.5px] text-muted">{date.format(p.publishedAt!)}</span>
                  </span>
                  <Counts likes={p.numbers.likes} comments={p.numbers.comments} views={p.numbers.views} known={p.numbers.measured} className="mt-0.5 sm:mt-0" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function Thumb({ post, small = false }: { post: Pick<PublishedPost, "imageUrl" | "topic" | "format">; small?: boolean }) {
  return (
    <span className={`relative block aspect-[4/5] overflow-hidden bg-canvas ${small ? "rounded-[7px]" : "rounded-[10px]"}`}>
      {post.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.imageUrl} alt={small ? "" : post.topic} loading="lazy" className="h-full w-full object-cover" />
      )}
      {post.format === "video" && (
        <span className={`absolute grid place-items-center rounded-full bg-black/65 text-white ${small ? "bottom-1 right-1 h-4 w-4" : "bottom-2 right-2 h-6 w-6"}`}>
          <IconPlay size={small ? 7 : 10} />
        </span>
      )}
    </span>
  );
}
