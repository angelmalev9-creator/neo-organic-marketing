import Link from "next/link";
import { and, asc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { PLAN_KINDS, planTargets } from "@/lib/plan";
import { localDate } from "@/lib/schedule";
import type { Business, Connection, PlanPost } from "@/lib/db/schema";
import { approveAll, savePlanSettings, toggleAutopilot } from "@/app/actions/plan";
import { ActionForm } from "@/components/action-form";
import { PlanRunner } from "@/components/plan/plan-runner";
import { VisualWorker } from "@/components/plan/visual-worker";
import { PlanStatus } from "@/components/plan/plan-status";
import { NetworkLogo } from "@/components/network-logo";
import { IconBroadcast, IconCalendar, IconCheck, IconSparkles } from "@/components/icons";
import { Card, IconTitle, Notice, PageHeader, btnCls, btnGhostCls, inputCls, selectCls } from "@/components/ui";

export const maxDuration = 300;

export default async function PlanHome() {
  const { business: b } = await requireBusiness();
  const learned = !!(b.analysis && b.brand);

  if (!learned) return <LearnStage b={b} />;

  const since = new Date(Date.now() - 21 * 86400_000);
  const [posts, conns, targets] = await Promise.all([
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
  ]);
  if (!posts.length) return <CreateStage b={b} />;

  const plan = posts.filter((p) => p.status !== "skipped" || p.scheduledAt > new Date());
  const drafts = posts.filter((p) => p.status === "draft").length;
  const pending = posts.filter((p) => ["draft", "approved"].includes(p.status) && p.visualStatus !== "done").length;
  const withVisual = posts.filter((p) => ["draft", "approved"].includes(p.status)).length;
  const published = posts.filter((p) => p.status === "published").length;
  const next = posts.find((p) => p.status === "approved" && p.scheduledAt > new Date());
  const metaConns = conns.filter((c) => PLAN_KINDS.includes(c.kind));

  return (
    <>
      <PageHeader
        title="Вашият план"
        subtitle={`AI научи ${b.name} и подготви публикациите за месеца. Всяка има визия 4:5 и излиза сама във Facebook и Instagram в своя час.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {drafts > 0 && (
              <form action={approveAll}>
                <input type="hidden" name="businessId" value={b.id} />
                <button className={btnCls}>
                  <IconCheck size={17} />
                  Одобри плана ({drafts})
                </button>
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

      <PlanStatus
        active={b.planActive}
        drafts={drafts}
        next={next ? { at: next.scheduledAt.toISOString(), topic: next.topic } : null}
        timezone={b.timezone}
        published={published}
        total={plan.length}
        targets={targets.map((t) => ({ kind: t.kind, name: t.name }))}
        brand={b.brand ? { industry: b.brand.industry, accent: b.brand.accent, city: b.brand.city } : null}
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
          <Notice tone="amber">Публикациите със статус „Чака одобрение“ няма да излязат, докато не ги одобрите. Натиснете „Одобри плана“ горе.</Notice>
        </div>
      )}

      <VisualWorker businessId={b.id} pending={pending} total={withVisual} />

      <PlanGrid posts={plan} timezone={b.timezone} />

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <PlanSettings b={b} conns={metaConns} />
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
function LearnStage({ b }: { b: Business }) {
  const failed = b.analysisStatus === "failed";
  return (
    <>
      <PageHeader title="AI научава бизнеса ви" subtitle={`Чете ${b.websiteUrl.replace(/^https?:\/\//, "")}, проучва клиентите и нишата и взима цветовете и стила на бранда. После прави плана за месеца.`} />
      <Card className="max-w-2xl">
        {failed && b.analysisError && <p className="mb-4 text-sm text-danger">{b.analysisError}</p>}
        <PlanRunner businessId={b.id} steps={["learn", "create"]} autoStart={!failed} label={failed ? "Опитай пак" : "Започни"} />
      </Card>
    </>
  );
}

function CreateStage({ b }: { b: Business }) {
  const failed = b.planStatus === "failed";
  return (
    <>
      <PageHeader title="Правим плана за месеца" subtitle="AI пише публикациите в тона на бранда ви и им слага дати. После рисува визия за всяка." />
      <Card className="max-w-2xl">
        {failed && b.planError && <p className="mb-4 text-sm text-danger">{b.planError}</p>}
        <PlanRunner businessId={b.id} steps={["create"]} autoStart={!failed} label={failed ? "Опитай пак" : "Направи плана"} />
      </Card>
    </>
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

function weekKey(d: Date, tz: string) {
  const { y, m, d: day } = localDate(d, tz);
  const local = new Date(Date.UTC(y, m, day));
  const monday = new Date(local.getTime() - ((local.getUTCDay() + 6) % 7) * 86400_000);
  return monday.toISOString().slice(0, 10);
}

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
      </div>
      <div className="p-3.5">
        <div className="text-[12px] font-medium text-subtle">{when}</div>
        <div className="mt-1 line-clamp-2 text-[14px] font-medium leading-snug text-ink">{p.topic || p.caption.slice(0, 80)}</div>
      </div>
    </Link>
  );
}

// ------------------------------------------------------------------ settings
function PlanSettings({ b, conns }: { b: Business; conns: Connection[] }) {
  const chosen = new Set(b.planNetworks ?? []);
  return (
    <Card title={<IconTitle tone="blue" icon={<IconBroadcast size={18} />}>Настройки на плана</IconTitle>}>
      <ActionForm action={savePlanSettings} submit="Запази" className="space-y-4">
        <input type="hidden" name="businessId" value={b.id} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-ink-2">Публикации седмично</span>
            <select name="postsPerWeek" defaultValue={String(b.planPostsPerWeek)} className={`${selectCls} w-full`}>
              {[2, 3, 4, 5, 6, 7].map((n) => (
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
        </div>
        {conns.length > 0 && (
          <div className="text-sm">
            <span className="mb-1.5 block font-medium text-ink-2">Къде да излизат</span>
            <div className="flex flex-wrap gap-2">
              {conns.map((c) => (
                <label key={c.id} className="press flex cursor-pointer items-center gap-2 rounded-full bg-canvas px-3 py-1.5 ring-1 ring-line has-[:checked]:bg-info-soft has-[:checked]:ring-primary/40">
                  <input type="checkbox" name="target" value={c.id} defaultChecked={chosen.size ? chosen.has(c.id) : ["facebook_page", "instagram"].includes(c.kind)} className="accent-[var(--color-primary)]" />
                  <NetworkLogo kind={c.kind} size={20} />
                  {c.name}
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
