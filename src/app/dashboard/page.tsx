import Link from "next/link";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { approveAll } from "@/app/actions/plan";
import { LockedPlan } from "@/components/billing/locked";
import { IconChevron, IconSliders } from "@/components/icons";
import { Agenda, type AgendaPost } from "@/components/plan/agenda";
import { ApproveDeck, type DeckPost } from "@/components/plan/approve-deck";
import { Autopilot } from "@/components/plan/autopilot";
import { MonthCalendar } from "@/components/plan/month-calendar";
import { PlanRunner } from "@/components/plan/plan-runner";
import { PlanViews } from "@/components/plan/plan-views";
import { VisualWorker } from "@/components/plan/visual-worker";
import { btnCls, btnGhostCls, PageHeader, panelCls } from "@/components/ui";
import { accessFor } from "@/lib/billing";
import { requireBusiness } from "@/lib/business";
import { db, schema } from "@/lib/db";
import type { Business, PlanPost } from "@/lib/db/schema";
import { openDays, planTargets, VISUALS_AHEAD_DAYS } from "@/lib/plan";
import { planSince, postNumbers, sumNumbers } from "@/lib/plan-math";
import type { Access } from "@/lib/plans";

export const maxDuration = 300;

export default async function PlanHome({ searchParams }: { searchParams: Promise<{ review?: string }> }) {
  const [{ business: b }, { review }] = await Promise.all([requireBusiness(), searchParams]);
  const learned = !!(b.analysis && b.brand);
  const access = await accessFor(b.id);

  if (!learned) return access.allowed ? <LearnStage b={b} /> : <Locked b={b} access={access} />;

  const [posts, targets, published] = await Promise.all([
    db
      .select()
      .from(schema.planPosts)
      .where(and(eq(schema.planPosts.businessId, b.id), gte(schema.planPosts.scheduledAt, planSince())))
      .orderBy(asc(schema.planPosts.scheduledAt))
      .limit(120),
    planTargets(b),
    db
      .select()
      .from(schema.planPosts)
      .where(and(eq(schema.planPosts.businessId, b.id), eq(schema.planPosts.status, "published")))
      .orderBy(desc(schema.planPosts.publishedAt))
      .limit(60),
  ]);
  if (!posts.length) return access.allowed ? <CreateStage b={b} /> : <Locked b={b} access={access} />;

  const now = new Date();
  const plan = posts.filter((p) => p.status !== "skipped" || p.scheduledAt > now);
  const ahead = plan.filter((p) => p.status !== "published");
  const waiting = posts.filter((p) => p.status === "draft");
  const passed = waiting.filter((p) => p.scheduledAt <= now).length;
  const asRow = (p: PlanPost, at: Date): AgendaPost => ({ id: p.id, topic: p.topic, caption: p.caption, imageUrl: p.imageUrl, format: p.format, status: p.status, visualStatus: p.visualStatus, visualAttempts: p.visualAttempts, results: p.results, at });
  const upcomingRows = ahead.map((p) => asRow(p, p.scheduledAt));
  const publishedRows = published.map((p) => asRow(p, p.publishedAt ?? p.scheduledAt));

  if (!access.allowed) {
    // Nothing runs and nothing is lost: what is ready, what went out, and the way back.
    const ready = posts.filter((p) => ["draft", "approved"].includes(p.status) && p.visualStatus === "done" && p.imageUrl);
    return (
      <>
        <PageHeader title="План" />
        <LockedPlan businessId={b.id} access={access} timezone={b.timezone} ready={ready.length} images={ready.map((p) => p.imageUrl!)} />
        <PlanViews
          counts={{ upcoming: ahead.length, published: published.length }}
          calendar={<MonthCalendar posts={plan} timezone={b.timezone} />}
          upcoming={<Agenda posts={upcomingRows} timezone={b.timezone} empty="Няма запазени публикации." />}
          published={<Agenda posts={publishedRows} timezone={b.timezone} empty="Още нищо не е публикувано." />}
        />
      </>
    );
  }

  // The deck shows finished posts only; the others join it once they are drawn.
  const deck: DeckPost[] = waiting
    .filter((p) => p.visualStatus === "done" && p.imageUrl)
    .map((p) => ({ id: p.id, topic: p.topic, pillar: p.pillar, caption: p.caption, imageUrl: p.imageUrl!, videoUrl: p.videoUrl, at: p.scheduledAt.toISOString(), passed: p.scheduledAt <= now }));
  // Visuals are made for the next five weeks, in the free days only for those before the end.
  const horizon = Math.min(Date.now() + VISUALS_AHEAD_DAYS * 86400_000, access.visualsUntil?.getTime() ?? Infinity);
  const near = posts.filter((p) => ["draft", "approved"].includes(p.status) && p.scheduledAt.getTime() < horizon);
  const pending = near.filter((p) => p.visualStatus !== "done").length;
  const after = access.state === "trial" || access.state === "trialing" ? posts.filter((p) => ["draft", "approved"].includes(p.status) && p.visualStatus !== "done" && p.scheduledAt.getTime() >= horizon).length : 0;
  const next = posts.find((p) => p.status === "approved" && p.scheduledAt > now);
  // Days without a post, after moving to a busier plan or taking posts out.
  const perWeek = Math.min(b.planPostsPerWeek, access.limits.postsPerWeek);
  const gaps = openDays({ ...b, planPostsPerWeek: perWeek }, posts.filter((p) => p.status !== "skipped" && p.scheduledAt > now).map((p) => p.scheduledAt), now);
  const month = published.filter((p) => p.publishedAt && p.publishedAt.getTime() > now.getTime() - 30 * 86400_000);
  const totals = sumNumbers(month.map((p) => postNumbers(p.results)));

  return (
    <>
      <PageHeader
        title="План"
        actions={
          <Link href="/dashboard/settings" className="press inline-flex h-10 items-center gap-2 rounded-[10px] border border-edge bg-white px-3 text-[14.5px] font-medium text-ink md:hidden">
            <IconSliders size={18} className="text-muted" /> Настройки
          </Link>
        }
      />

      <div className="grid items-start gap-x-4 lg:grid-cols-2">
        {waiting.length > 0 && (
          <section className={`${panelCls} mb-4 p-4 lg:order-2`}>
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-semibold leading-snug tracking-[-0.01em] text-ink">{waiting.length === 1 ? "Една публикация чака" : `${waiting.length} публикации чакат`} одобрение</h2>
                <p className="mt-1 text-[14.5px] leading-snug text-muted">
                  {passed > 0
                    ? passed === 1
                      ? "Датата на една мина. Щом я одобрите, минава на първия свободен ден."
                      : `Датите на ${passed} минаха. Щом ги одобрите, минават на първите свободни дни.`
                    : "Без вашето одобрение нищо не излиза."}
                </p>
              </div>
              {deck.length > 0 && (
                <div className="flex shrink-0 max-[359px]:hidden" aria-hidden="true">
                  {deck.slice(0, 3).map((p, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={p.id} src={p.imageUrl} alt="" className="-ml-5 aspect-[4/5] w-11 rounded-[7px] border-2 border-white object-cover first:ml-0" style={{ zIndex: 3 - i }} />
                  ))}
                </div>
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {deck.length > 0 && (
                <ApproveDeck posts={deck} name={b.name} logoUrl={b.brand?.logoInfo?.url} accent={b.brand?.accent ?? "#171717"} timezone={b.timezone} waitingVisual={waiting.length - deck.length} openAtStart={review === "1"} className={`${btnCls} w-full px-2!`} />
              )}
              <form action={approveAll} className={deck.length ? "" : "col-span-2"}>
                <input type="hidden" name="businessId" value={b.id} />
                <button className={`${btnGhostCls} w-full px-2!`}>Одобри всички</button>
              </form>
            </div>
          </section>
        )}
        <div className="lg:order-1">
          <Autopilot businessId={b.id} active={b.planActive} next={next ? { id: next.id, at: next.scheduledAt, topic: next.topic } : null} timezone={b.timezone} targets={targets.map((t) => ({ kind: t.kind, name: t.name }))} />
        </div>
        {month.length > 0 && (
          <Link href="/dashboard/results" className={`${panelCls} mb-4 flex items-center gap-3 px-4 py-3 hover:bg-canvas/60 active:bg-canvas ${waiting.length ? "lg:hidden" : "lg:order-3"}`}>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] text-muted">Последните 30 дни</span>
              <span className="block text-[15px] font-medium text-ink">{totals.measured ? `${totals.likes.toLocaleString("bg-BG")} харесвания, ${totals.comments.toLocaleString("bg-BG")} коментара` : `${month.length === 1 ? "1 публикация" : `${month.length} публикации`}, резултатите идват скоро`}</span>
            </span>
            <IconChevron size={18} className="shrink-0 text-subtle" />
          </Link>
        )}
      </div>

      <VisualWorker businessId={b.id} pending={pending} total={near.length} />
      {gaps >= 4 && (
        <section className={`${panelCls} mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 p-4`}>
          <p className="min-w-0 flex-1 basis-64 text-[15px] leading-snug text-ink-2">
            <span className="font-semibold text-ink">{gaps} дни в плана са без публикация.</span> Настройката е за {perWeek === 7 ? "публикация всеки ден" : `${perWeek} на седмица`}.
          </p>
          <PlanRunner businessId={b.id} steps={["fill"]} label="Попълни дните" quiet />
        </section>
      )}
      {after > 0 && (
        <section className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[14px] border border-primary/25 bg-primary-soft p-4">
          <p className="min-w-0 flex-1 basis-64 text-[15px] leading-snug text-ink">
            <span className="font-semibold">Още {after === 1 ? "една публикация е написана" : `${after} публикации са написани`}.</span> {after === 1 ? "Визията ѝ се прави" : "Визиите им се правят"}
            {access.state === "trialing" ? " с началото на платения месец." : ", щом изберете план."}
          </p>
          {access.state === "trial" && (
            <Link href="/dashboard/billing" className={btnGhostCls}>
              Избери план
            </Link>
          )}
        </section>
      )}

      <div className="mt-7">
        <PlanViews
          counts={{ upcoming: ahead.length, published: published.length }}
          calendar={<MonthCalendar posts={plan} timezone={b.timezone} />}
          upcoming={<Agenda posts={upcomingRows} timezone={b.timezone} later={access.visualsUntil} empty="Няма предстоящи публикации. Следващият месец се пише седмица преди края на плана." />}
          published={<Agenda posts={publishedRows} timezone={b.timezone} empty="Още нищо не е публикувано." />}
        />
      </div>
    </>
  );
}

// ------------------------------------------------------------------ before the first plan
function Stage({ title, text, error, children }: { title: string; text: string; error?: string | null; children: React.ReactNode }) {
  return (
    <div className="max-w-[560px]">
      <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink md:text-[30px]">{title}</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-muted">{text}</p>
      {error && <p className="mt-4 rounded-[12px] bg-danger-soft px-4 py-3 text-[14.5px] text-danger">{error}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

/** A business without a trial or a subscription that has no plan yet. */
function Locked({ b, access }: { b: Business; access: Access }) {
  return (
    <>
      <PageHeader title={b.name} subtitle="Щом изберете план, прочитаме сайта, пишем месеца и правим визиите." />
      <LockedPlan businessId={b.id} access={access} timezone={b.timezone} />
    </>
  );
}

function LearnStage({ b }: { b: Business }) {
  const failed = b.analysisStatus === "failed";
  const host = b.websiteUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return (
    <Stage title={`Запознаваме се с ${b.name}`} text={`Четем ${host}: какво предлагате, на кого и на какви цени, и взимаме логото и цветовете ви. После пишем плана за месеца.`} error={failed ? b.analysisError : null}>
      <PlanRunner businessId={b.id} steps={["learn", "create"]} autoStart={!failed} label={failed ? "Опитай пак" : "Започни"} />
    </Stage>
  );
}

function CreateStage({ b }: { b: Business }) {
  const failed = b.planStatus === "failed";
  return (
    <Stage title="Пишем плана за месеца" text="Всяка публикация е в тона на бизнеса ви и има дата и час. Визиите се правят веднага след това." error={failed ? b.planError : null}>
      <PlanRunner businessId={b.id} steps={["create"]} autoStart={!failed} label={failed ? "Опитай пак" : "Направи плана"} />
    </Stage>
  );
}
