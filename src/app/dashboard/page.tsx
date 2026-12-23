import Link from "next/link";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { accessFor } from "@/lib/billing";
import { openDays, PLAN_KINDS, planTargets, VISUALS_AHEAD_DAYS } from "@/lib/plan";
import { PLANS, type Access } from "@/lib/plans";
import type { Business, Connection, PlanPost } from "@/lib/db/schema";
import { approveAll, savePlanSettings, toggleAutopilot } from "@/app/actions/plan";
import { ActionForm } from "@/components/action-form";
import { LockedPlan } from "@/components/billing/locked";
import { PlanRunner } from "@/components/plan/plan-runner";
import { VisualWorker } from "@/components/plan/visual-worker";
import { PlanStatus } from "@/components/plan/plan-status";
import { NetworkLogo } from "@/components/network-logo";
import { PhonePreview } from "@/components/plan/phone-preview";
import { MonthCalendar } from "@/components/plan/month-calendar";
import { ApproveDeck, type DeckPost } from "@/components/plan/approve-deck";
import { Counts, PlanResults } from "@/components/plan/plan-results";
import { planSince, postNumbers, weekKey } from "@/lib/plan-math";
import { IconBroadcast, IconCalendar, IconPlay, IconSparkles } from "@/components/icons";
import { Card, IconTitle, Notice, PageHeader, btnGhostCls, inputCls, selectCls } from "@/components/ui";

export const maxDuration = 300;

export default async function PlanHome({ searchParams }: { searchParams: Promise<{ review?: string }> }) {
  const [{ business: b }, { review }] = await Promise.all([requireBusiness(), searchParams]);
  const learned = !!(b.analysis && b.brand);
  const access = await accessFor(b.id);

  if (!learned) return access.allowed ? <LearnStage b={b} /> : <Locked b={b} access={access} />;

  const since = planSince();
  const [posts, conns, targets, published] = await Promise.all([
    db
      .select()
      .from(schema.planPosts)
      .where(and(eq(schema.planPosts.businessId, b.id), gte(schema.planPosts.scheduledAt, since)))
      .orderBy(asc(schema.planPosts.scheduledAt))
      .limit(120),
    db
      .select()
      .from(schema.connections)
      .where(eq(schema.connections.businessId, b.id)),
    planTargets(b),
    // Everything that went out, for the results: newest first.
    db
      .select({
        id: schema.planPosts.id,
        topic: schema.planPosts.topic,
        caption: schema.planPosts.caption,
        imageUrl: schema.planPosts.imageUrl,
        format: schema.planPosts.format,
        results: schema.planPosts.results,
        publishedAt: schema.planPosts.publishedAt,
      })
      .from(schema.planPosts)
      .where(and(eq(schema.planPosts.businessId, b.id), eq(schema.planPosts.status, "published")))
      .orderBy(desc(schema.planPosts.publishedAt))
      .limit(400),
  ]);
  if (!posts.length) return access.allowed ? <CreateStage b={b} /> : <Locked b={b} access={access} />;

  const now = new Date();
  const plan = posts.filter((p) => p.status !== "skipped" || p.scheduledAt > now);
  const waiting = posts.filter((p) => p.status === "draft");
  const drafts = waiting.length;
  const passed = waiting.filter((p) => p.scheduledAt <= now).length;
  // The deck shows finished posts only; the others join it once AI has drawn them.
  const deck: DeckPost[] = waiting
    .filter((p) => p.visualStatus === "done" && p.imageUrl)
    .map((p) => ({ id: p.id, topic: p.topic, pillar: p.pillar, caption: p.caption, imageUrl: p.imageUrl!, videoUrl: p.videoUrl, at: p.scheduledAt.toISOString(), passed: p.scheduledAt <= now }));
  // Visuals are made for the next five weeks; later posts get theirs as their time comes nearer.
  // In the free days only those before the end are drawn.
  const horizon = Math.min(Date.now() + VISUALS_AHEAD_DAYS * 86400_000, access.visualsUntil?.getTime() ?? Infinity);
  const near = posts.filter((p) => ["draft", "approved"].includes(p.status) && p.scheduledAt.getTime() < horizon);
  const after = access.state === "trial" || access.state === "trialing" ? posts.filter((p) => ["draft", "approved"].includes(p.status) && p.visualStatus !== "done" && p.scheduledAt.getTime() >= horizon).length : 0;
  const pending = near.filter((p) => p.visualStatus !== "done").length;
  const withVisual = near.length;
  const next = posts.find((p) => p.status === "approved" && p.scheduledAt > new Date());
  const preview = next ?? posts.find((p) => ["draft", "approved"].includes(p.status) && p.scheduledAt > new Date()) ?? posts[0];
  const previewWhen = new Intl.DateTimeFormat("bg-BG", { timeZone: b.timezone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(preview.scheduledAt);
  // Only what is switched on: the chosen Facebook Page, its Instagram and YouTube.
  const metaConns = conns.filter((c) => PLAN_KINDS.includes(c.kind) && c.enabled);

  if (!access.allowed) {
    // Nothing runs and nothing is lost: what is ready, what went out, the calendar, and the way back.
    const ready = posts.filter((p) => ["draft", "approved"].includes(p.status) && p.visualStatus === "done" && p.imageUrl);
    return (
      <>
        <PageHeader title="Вашият план" subtitle={`Планът на ${b.name} е спрян. Нищо не излиза, докато не изберете абонамент.`} />
        <LockedPlan businessId={b.id} access={access} timezone={b.timezone} ready={ready.length} images={ready.map((p) => p.imageUrl!)} />
        <PlanResults businessId={b.id} timezone={b.timezone} posts={published} />
        <h2 className="mb-4 text-[22px] font-semibold tracking-tight text-ink">Запазените публикации</h2>
        <PlanGrid posts={plan} timezone={b.timezone} />
      </>
    );
  }
  // Days without a post, after moving to a busier plan or taking posts out.
  const perWeek = Math.min(b.planPostsPerWeek, access.limits.postsPerWeek);
  const gaps = openDays({ ...b, planPostsPerWeek: perWeek }, posts.filter((p) => p.status !== "skipped" && p.scheduledAt > now).map((p) => p.scheduledAt), now);

  return (
    <>
      <PageHeader
        title="Вашият план"
        subtitle={`AI научи ${b.name} и подготви публикациите за месеца. Всяка има визия 4:5 и излиза сама във Facebook и Instagram в своя час.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {deck.length > 0 && (
              <ApproveDeck posts={deck} name={b.name} logoUrl={b.brand?.logoInfo?.url} accent={b.brand?.accent ?? "#fe5f04"} timezone={b.timezone} waitingVisual={drafts - deck.length} openAtStart={review === "1"} />
            )}
            {drafts > 0 && (
              <form action={approveAll}>
                <input type="hidden" name="businessId" value={b.id} />
                <button className={btnGhostCls}>Одобри всички ({drafts})</button>
              </form>
            )}
            <form action={toggleAutopilot}>
              <input type="hidden" name="businessId" value={b.id} />
              <input type="hidden" name="on" value={b.planActive ? "0" : "1"} />
              <button className={btnGhostCls}>{b.planActive ? "Пауза" : "Пусни плана"}</button>
            </form>
          </div>
        }
      />

      <div className="mb-12 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <PlanStatus
            active={b.planActive}
            drafts={drafts}
            next={next ? { at: next.scheduledAt.toISOString(), topic: next.topic } : null}
            timezone={b.timezone}
            published={published.length}
            total={plan.length}
            targets={targets.map((t) => ({ kind: t.kind, name: t.name }))}
            brand={b.brand ? { industry: b.brand.industry, accent: b.brand.accent, city: b.brand.city, logoUrl: b.brand.logoInfo?.url ?? "" } : null}
          />
          {!targets.length && (
            <div className="mb-6">
              <Notice tone="amber">
                Свържете Facebook страницата си (и Instagram към нея), за да излизат публикациите.{" "}
                <Link href="/dashboard/channels" className="font-medium underline underline-offset-2">
                  Свържи канали
                </Link>
              </Notice>
            </div>
          )}
          {drafts > 0 && b.planActive && (
            <div className="mb-6">
              <Notice tone="amber">
                {drafts === 1 ? "Една публикация чака" : `${drafts} публикации чакат`} вашето „да“.
                {passed > 0 &&
                  (passed === 1
                    ? " Една е с минала дата: щом я одобрите, отива в следващия свободен ден."
                    : ` ${passed} са с минала дата: щом ги одобрите, отиват в следващите свободни дни, по една на ден.`)}
              </Notice>
            </div>
          )}
          <VisualWorker businessId={b.id} pending={pending} total={withVisual} />
          {gaps >= 4 && (
            <div className="mb-6 rounded-2xl bg-surface p-5 shadow-card ring-1 ring-black/[0.04]">
              <p className="mb-4 text-[15px] leading-relaxed text-ink-2">
                <span className="font-semibold text-ink">{gaps} дни в плана са без публикация.</span> Настройката ви е за {perWeek === 7 ? "публикация всеки ден" : `${perWeek} публикации на седмица`}. AI може да ги допише още сега.
              </p>
              <PlanRunner businessId={b.id} steps={["fill"]} label="Попълни свободните дни" />
            </div>
          )}
          {after > 0 && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-primary-soft px-5 py-4 ring-1 ring-primary/20">
              <p className="min-w-0 flex-1 basis-64 text-[14.5px] leading-relaxed text-ink">
                <span className="font-semibold">Още {after === 1 ? "една публикация е написана" : `${after} публикации са написани`}.</span>{" "}
                {after === 1 ? "Визията ѝ се рисува" : "Визиите им се рисуват"}
                {access.state === "trialing" ? " с началото на платения месец." : ", щом изберете план."}
              </p>
              {access.state === "trial" && (
                <Link href="/dashboard/billing" className="press rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover">
                  Избери план
                </Link>
              )}
            </div>
          )}
        </div>
        <div className="lg:sticky lg:top-10">
          <Link href={`/dashboard/plan/${preview.id}`} className="block transition-transform duration-500 ease-out-expo hover:-translate-y-1">
            <PhonePreview name={b.name} logoUrl={b.brand?.logoInfo?.url} accent={b.brand?.accent} imageUrl={preview.imageUrl} videoUrl={preview.videoUrl} caption={preview.caption} when={previewWhen} />
          </Link>
          <p className="mt-4 text-center text-[13px] text-muted">{next ? "Така ще изглежда следващата публикация" : "Така ще изглежда публикацията в Instagram"}</p>
        </div>
      </div>

      <PlanResults businessId={b.id} timezone={b.timezone} posts={published} />

      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="text-[22px] font-semibold tracking-tight text-ink">Календар</h2>
        <span className="text-[13px] text-muted">{plan.length} публикации</span>
      </div>
      <div className="mb-12 hidden md:block">
        <MonthCalendar posts={plan} timezone={b.timezone} />
      </div>
      <h2 className="mb-4 text-[22px] font-semibold tracking-tight text-ink md:hidden">Публикациите</h2>
      <div className="md:hidden">
        <PlanGrid posts={plan} timezone={b.timezone} />
      </div>
      <details className="group mt-2 hidden md:block">
        <summary className="press inline-flex cursor-pointer list-none items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-ink ring-1 ring-line-strong">Всички публикации като списък</summary>
        <div className="mt-6">
          <PlanGrid posts={plan} timezone={b.timezone} />
        </div>
      </details>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <PlanSettings b={b} conns={metaConns} access={access} />
        <Card title={<IconTitle tone="green" icon={<IconCalendar size={18} />}>Следващият месец</IconTitle>}>
          <p className="mb-4 text-sm leading-relaxed text-muted">
            Седмица преди края на плана AI сам пише следващия месец{b.planAutoApprove ? " и го пуска." : ". Ще го видите тук за одобрение."} Ако искате, можете да го добавите още сега.
          </p>
          <PlanRunner businessId={b.id} steps={["create"]} label="Добави следващия месец" />
        </Card>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ stages
function StageCard({ eyebrow, title, text, accent, children }: { eyebrow: string; title: string; text: string; accent?: string; children: React.ReactNode }) {
  return (
    <div className="relative mx-auto mt-4 max-w-3xl overflow-hidden rounded-[32px] bg-surface p-8 shadow-float ring-1 ring-black/[0.04] md:p-12">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 animate-drift-a rounded-full opacity-50 blur-3xl" style={{ background: accent ?? "#fe5f04" }} />
      <div className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 animate-drift-b rounded-full bg-[#ffb27d] opacity-30 blur-3xl" />
      <div className="relative">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-canvas px-3 py-1 text-[12px] font-semibold text-ink-2">
          <IconSparkles size={14} className="text-primary" />
          {eyebrow}
        </div>
        <h1 className="text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink md:text-[44px]">{title}</h1>
        <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-muted">{text}</p>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}

/** A business without a trial or a subscription that has no plan yet. */
function Locked({ b, access }: { b: Business; access: Access }) {
  return (
    <>
      <PageHeader title={b.name} subtitle="AI започва, щом изберете план: научава бизнеса от сайта, пише месеца и рисува визиите." />
      <LockedPlan businessId={b.id} access={access} timezone={b.timezone} />
    </>
  );
}

function LearnStage({ b }: { b: Business }) {
  const failed = b.analysisStatus === "failed";
  const host = b.websiteUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return (
    <StageCard eyebrow={host} title="AI научава бизнеса ви" text="Чете сайта, проучва клиентите и нишата и взима цветовете, логото и стила на бранда. После прави плана за месеца.">
      {failed && b.analysisError && <p className="mb-4 text-sm text-danger">{b.analysisError}</p>}
      <PlanRunner businessId={b.id} steps={["learn", "create"]} autoStart={!failed} label={failed ? "Опитай пак" : "Започни"} />
    </StageCard>
  );
}

function CreateStage({ b }: { b: Business }) {
  const failed = b.planStatus === "failed";
  return (
    <StageCard eyebrow="План за месеца" title="Пишем публикациите ви" text="AI пише всяка публикация в тона на бранда и ѝ слага дата и час. После рисува визия за всяка." accent={b.brand?.accent}>
      {failed && b.planError && <p className="mb-4 text-sm text-danger">{b.planError}</p>}
      <PlanRunner businessId={b.id} steps={["create"]} autoStart={!failed} label={failed ? "Опитай пак" : "Направи плана"} />
    </StageCard>
  );
}

// ------------------------------------------------------------------ the grid
const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: "Чака одобрение", cls: "bg-warn-soft text-warn" },
  approved: { label: "Одобрена", cls: "bg-info-soft text-info" },
  publishing: { label: "Публикува се", cls: "bg-info-soft text-info" },
  published: { label: "Публикувана", cls: "bg-success-soft text-success" },
  failed: { label: "Грешка", cls: "bg-danger-soft text-danger" },
  skipped: { label: "Пропусната", cls: "bg-canvas text-subtle" },
};

function PlanGrid({ posts, timezone }: { posts: PlanPost[]; timezone: string }) {
  const weeks = new Map<string, PlanPost[]>();
  for (const p of posts) {
    const k = weekKey(p.scheduledAt, timezone);
    weeks.set(k, [...(weeks.get(k) ?? []), p]);
  }
  const range = (k: string) => {
    const a = new Date(k + "T12:00:00Z");
    const z = new Date(a.getTime() + 6 * 86400_000);
    const f = new Intl.DateTimeFormat("bg-BG", { day: "numeric", month: "short", timeZone: "UTC" });
    return `${f.format(a)} – ${f.format(z)}`;
  };
  return (
    <div className="space-y-10">
      {[...weeks].map(([k, list]) => (
        <section key={k}>
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">Седмица {range(k)}</h2>
          <div className="stagger grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {list.map((p) => (
              <PostCard key={p.id} p={p} timezone={timezone} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function PostCard({ p, timezone }: { p: PlanPost; timezone: string }) {
  const s = STATUS[p.status] ?? STATUS.draft;
  const n = p.status === "published" ? postNumbers(p.results) : null;
  const when = new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(p.scheduledAt);
  return (
    <Link href={`/dashboard/plan/${p.id}`} className="lift group block overflow-hidden rounded-[20px] bg-surface shadow-card ring-1 ring-black/[0.04]">
      <div className="relative aspect-[4/5] overflow-hidden bg-canvas">
        {p.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imageUrl} alt={p.topic} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.03]" />
        ) : (
          <div className="absolute inset-0 grid place-items-center">
            <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-canvas via-white to-canvas" />
            <div className="relative flex flex-col items-center gap-2 px-4 text-center">
              {p.visualStatus === "failed" && p.visualAttempts >= 3 ? (
                <span className="text-xs font-medium text-danger">Визията не стана</span>
              ) : (
                <>
                  <IconSparkles size={22} className="text-primary" />
                  <span className="text-xs font-medium text-ink-2">{p.visualStatus === "running" ? "AI рисува…" : "Чака визия"}</span>
                </>
              )}
            </div>
          </div>
        )}
        <span className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur ${s.cls}`}>{s.label}</span>
        {p.format === "video" && (
          <span className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <IconPlay size={11} /> Reel
          </span>
        )}
      </div>
      <div className="p-3.5">
        <div className="text-[12px] font-medium text-subtle">{when}</div>
        <div className="mt-1 line-clamp-2 text-[14px] font-medium leading-snug text-ink">{p.topic || p.caption.slice(0, 80)}</div>
        {n && <Counts likes={n.likes} comments={n.comments} views={n.views} known={n.measured} className="mt-2" />}
      </div>
    </Link>
  );
}

// ------------------------------------------------------------------ settings
function PlanSettings({ b, conns, access }: { b: Business; conns: Connection[]; access: Access }) {
  const { postsPerWeek, videosPerWeek } = access.limits;
  const chosen = new Set(b.planNetworks ?? []);
  return (
    <Card title={<IconTitle tone="blue" icon={<IconBroadcast size={18} />}>Настройки на плана</IconTitle>}>
      <ActionForm action={savePlanSettings} submit="Запази" className="space-y-4">
        <input type="hidden" name="businessId" value={b.id} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-ink-2">Публикации седмично</span>
            <select name="postsPerWeek" defaultValue={String(Math.min(b.planPostsPerWeek, postsPerWeek))} className={`${selectCls} w-full`}>
              {[2, 3, 4, 5, 6, 7].filter((n) => n <= postsPerWeek).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-ink-2">Час</span>
            <input name="time" type="time" defaultValue={b.planTime} className={inputCls} />
          </label>
          <label className="col-span-2 block text-sm">
            <span className="mb-1.5 block font-medium text-ink-2">От тях видеа (Reels с глас и субтитри)</span>
            <select name="videosPerWeek" defaultValue={String(Math.min(b.planVideosPerWeek, videosPerWeek))} className={`${selectCls} w-full`}>
              {[0, 1, 2, 3].filter((n) => n <= videosPerWeek).map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "без видеа" : `${n} седмично`}
                </option>
              ))}
            </select>
          </label>
        </div>
        {access.plan === "basic" && access.mode === "live" && (
          <p className="text-[13px] text-muted">
            „{PLANS.basic.name}“ включва до {PLANS.basic.limits.postsPerWeek} публикации и {PLANS.basic.limits.videosPerWeek} видео седмично.{" "}
            <Link href="/dashboard/billing" className="font-medium text-primary-ink">
              Мини на „{PLANS.daily.name}“
            </Link>
          </p>
        )}
        {conns.length > 0 && (
          <div className="text-sm">
            <span className="mb-1.5 block font-medium text-ink-2">Къде да излизат</span>
            <div className="flex flex-wrap gap-2">
              {conns.map((c) => (
                <label key={c.id} className="press flex cursor-pointer items-center gap-2 rounded-full bg-canvas px-3 py-1.5 ring-1 ring-line has-[:checked]:bg-info-soft has-[:checked]:ring-primary/40">
                  <input type="checkbox" name="target" value={c.id} defaultChecked={chosen.size ? chosen.has(c.id) : ["facebook_page", "instagram", "youtube"].includes(c.kind)} className="accent-[var(--color-primary)]" />
                  <NetworkLogo kind={c.kind} size={20} />
                  {c.name}
                  {c.kind === "youtube" && <span className="text-[12px] text-muted">(само видеата)</span>}
                </label>
              ))}
            </div>
          </div>
        )}
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="autoApprove" defaultChecked={b.planAutoApprove} className="mt-0.5 accent-[var(--color-primary)]" />
          <span>
            <span className="font-medium text-ink">Публикувай без одобрение</span>
            <span className="block text-muted">Новите месеци излизат направо. Пак можете да промените или спрете всяка публикация преди часа ѝ.</span>
          </span>
        </label>
      </ActionForm>
    </Card>
  );
}
