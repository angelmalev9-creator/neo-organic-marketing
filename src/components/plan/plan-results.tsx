import Link from "next/link";
import { similarPost } from "@/app/actions/plan";
import type { PlanPost } from "@/lib/db/schema";
import { byReaction, lessons, postNumbers, reaction, sumNumbers, weeksInARow } from "@/lib/plan-math";
import { ActionForm } from "@/components/action-form";
import { CountUp } from "@/components/motion";
import { IconBubble, IconHeart, IconPlay, IconSparkles } from "@/components/icons";
import { SinceLast } from "@/components/plan/since-last";
import { btnGhostCls } from "@/components/ui";

export type PublishedPost = Pick<PlanPost, "id" | "topic" | "caption" | "imageUrl" | "format" | "results" | "publishedAt">;

const MEASURED_FOR_LESSONS = 5;

/** What the plan brought so far: real numbers from the networks, the strongest post and what AI takes from it. */
export function PlanResults({ businessId, timezone, posts }: { businessId: string; timezone: string; posts: PublishedPost[] }) {
  const list = posts.filter((p) => p.publishedAt).map((p) => ({ ...p, numbers: postNumbers(p.results) }));
  if (!list.length) return null;
  const month = Date.now() - 30 * 86400_000;
  const recent = list.filter((p) => p.publishedAt!.getTime() > month);
  const totals = sumNumbers(recent.map((p) => p.numbers));
  const all = sumNumbers(list.map((p) => p.numbers));
  const measured = list.filter((p) => p.numbers.measured);
  const [best] = [...(recent.some((p) => p.numbers.measured) ? recent : list)].filter((p) => p.numbers.measured && (reaction(p.numbers) > 0 || p.numbers.views > 0)).sort((a, b) => byReaction(a.numbers, b.numbers));
  const weeks = weeksInARow(
    list.map((p) => p.publishedAt!),
    timezone,
  );
  const learning = lessons(list).best;
  const left = MEASURED_FOR_LESSONS - measured.length;

  return (
    <section className="mb-12">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-ink">Резултати</h2>
          <p className="mt-0.5 text-[13px] text-muted">
            {recent.length === 1 ? "1 публикация" : `${recent.length} публикации`} за последните 30 дни
            {weeks > 1 && `, ${weeks} седмици подред`}
          </p>
        </div>
        <SinceLast businessId={businessId} totals={{ likes: all.likes, comments: all.comments, views: all.views }} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[22px] bg-black/[0.06] shadow-card ring-1 ring-black/[0.04] lg:grid-cols-1">
          <Total label="Харесвания" value={totals.likes} known={totals.measured} />
          <Total label="Коментари" value={totals.comments} known={totals.measured} />
          <Total label="Гледания" value={totals.views} known={totals.measured && totals.views > 0} />
        </div>

        {best ? (
          <div className="flex min-w-0 gap-4 rounded-[22px] bg-surface p-4 shadow-card ring-1 ring-black/[0.04] sm:gap-5 sm:p-5">
            <Link href={`/dashboard/plan/${best.id}`} className="lift relative block w-[118px] shrink-0 self-start overflow-hidden rounded-2xl bg-canvas sm:w-[168px]">
              <Thumb post={best} />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="self-start rounded-full bg-warn-soft px-2.5 py-1 text-[11.5px] font-semibold text-warn">Най-силната публикация</span>
              <Link href={`/dashboard/plan/${best.id}`} className="mt-2.5 line-clamp-3 text-[17px] font-semibold leading-snug tracking-tight text-ink">
                {best.topic || best.caption.slice(0, 80)}
              </Link>
              <Counts likes={best.numbers.likes} comments={best.numbers.comments} views={best.numbers.views} className="mt-2" />
              <ActionForm action={similarPost} submit="Още като тази" pendingText="AI пише…" className="mt-auto pt-4" buttonClass={btnGhostCls}>
                <input type="hidden" name="id" value={best.id} />
              </ActionForm>
            </div>
          </div>
        ) : (
          <div className="grid place-items-center rounded-[22px] bg-surface p-8 text-center text-[15px] leading-relaxed text-muted shadow-card ring-1 ring-black/[0.04]">
            <p className="max-w-xs">Числата идват направо от мрежите до няколко часа след публикуването.</p>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start gap-3 rounded-[22px] bg-surface px-5 py-4 text-[14px] leading-relaxed text-ink-2 shadow-card ring-1 ring-black/[0.04]">
        <IconSparkles size={18} className="mt-0.5 shrink-0 text-primary" />
        {learning.length ? (
          <p>
            AI вече се учи от вашите последователи. Следващият месец тръгва от това, което работи при вас: {learning.map((p) => `„${p.topic}“`).join(", ")}.
          </p>
        ) : (
          <p>
            {left > 0
              ? `Още ${left === 1 ? "една публикация с резултати" : `${left} публикации с резултати`} и AI ще пише следващия месец според това, което харесват точно вашите хора.`
              : "AI следи кое харесват вашите хора. Щом някоя публикация се откъсне напред, следващият месец тръгва от нея."}
          </p>
        )}
      </div>

      {list.length > 1 && (
        <div className="-mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:px-0">
          {list.slice(0, 12).map((p) => (
            <Link key={p.id} href={`/dashboard/plan/${p.id}`} className="block w-[116px] shrink-0">
              <span className="relative block overflow-hidden rounded-2xl bg-canvas ring-1 ring-black/[0.05]">
                <Thumb post={p} />
              </span>
              <Counts likes={p.numbers.likes} comments={p.numbers.comments} known={p.numbers.measured} className="mt-1.5 justify-center" />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

function Total({ label, value, known }: { label: string; value: number; known: boolean }) {
  return (
    <div className="flex flex-col justify-center bg-surface px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="text-[12.5px] text-muted sm:text-[14px]">{label}</div>
      <div className="mt-1 text-[24px] font-semibold tabular-nums tracking-tight text-ink sm:text-[32px] lg:mt-0">{known ? <CountUp value={value} /> : <span className="text-subtle">–</span>}</div>
    </div>
  );
}

function Thumb({ post }: { post: Pick<PublishedPost, "imageUrl" | "topic" | "format"> }) {
  return (
    <span className="block aspect-[4/5]">
      {post.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.imageUrl} alt={post.topic} loading="lazy" className="h-full w-full object-cover" />
      )}
      {post.format === "video" && (
        <span className="absolute bottom-2 right-2 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white">
          <IconPlay size={10} />
        </span>
      )}
    </span>
  );
}

/** Likes, comments and views in one quiet line. */
export function Counts({ likes, comments, views = 0, known = true, className = "" }: { likes: number; comments: number; views?: number; known?: boolean; className?: string }) {
  if (!known) return <div className={`flex text-[12px] text-subtle ${className}`}>още броим</div>;
  const f = (n: number) => n.toLocaleString("bg-BG");
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium tabular-nums text-ink-2 ${className}`}>
      <span className="inline-flex items-center gap-1" title="Харесвания">
        <IconHeart size={14} className="fill-primary text-primary" /> {f(likes)}
      </span>
      <span className="inline-flex items-center gap-1" title="Коментари">
        <IconBubble size={14} /> {f(comments)}
      </span>
      {views > 0 && <span className="font-normal text-muted">{views === 1 ? "1 гледане" : `${f(views)} гледания`}</span>}
    </div>
  );
}
