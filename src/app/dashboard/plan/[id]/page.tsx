import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { accessFor } from "@/lib/billing";
import { requireBusiness } from "@/lib/business";
import { localDate } from "@/lib/schedule";
import type { PosterSpec } from "@/lib/design/style";
import { redrawPlanVisual, setPostStatus, similarPost, updatePlanPost } from "@/app/actions/plan";
import { ActionForm } from "@/components/action-form";
import { Counts } from "@/components/plan/plan-results";
import { networkLabel } from "@/components/network-logo";
import { postNumbers } from "@/lib/plan-math";
import { VisualAgain } from "@/components/plan/visual-again";
import { PostWorker } from "@/components/plan/post-worker";
import { IconChevron, IconSparkles } from "@/components/icons";
import { Card, btnCls, btnDangerCls, btnGhostCls, inputCls } from "@/components/ui";

export const maxDuration = 300;

const STATUS: Record<string, string> = {
  draft: "Чака одобрение",
  approved: "Одобрена — ще излезе в своя час",
  publishing: "Публикува се",
  published: "Публикувана",
  failed: "Грешка при публикуване",
  skipped: "Пропусната",
};

export default async function PlanPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business: b } = await requireBusiness();
  const [p] = await db
    .select()
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.id, id), eq(schema.planPosts.businessId, b.id)));
  if (!p) notFound();
  const access = await accessFor(b.id);
  // Without a trial or a subscription, and for posts after their end, nothing new is drawn.
  const mayDraw = access.allowed && (!access.visualsUntil || p.scheduledAt < access.visualsUntil);
  const spec = (p.design as { spec?: PosterSpec } | null)?.spec;
  const heroNote = (p.design as { hero?: { error?: string } } | null)?.hero;
  const locked = ["publishing", "published"].includes(p.status);
  const ld = localDate(p.scheduledAt, b.timezone);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: b.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(p.scheduledAt);
  const date = `${ld.y}-${String(ld.m + 1).padStart(2, "0")}-${String(ld.d).padStart(2, "0")}`;
  const when = new Intl.DateTimeFormat("bg-BG", { timeZone: b.timezone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(p.scheduledAt);
  const results = Object.values(p.results ?? {});
  const numbers = postNumbers(p.results);
  const passed = p.status === "draft" && p.scheduledAt <= new Date();

  return (
    <>
      <Link href="/dashboard" className="press mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink">
        <IconChevron size={16} className="rotate-180" />
        План
      </Link>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,460px)_1fr]">
        <div>
          <div className={`relative overflow-hidden rounded-[24px] bg-canvas shadow-float ring-1 ring-black/[0.05] ${p.format === "video" ? "mx-auto aspect-[9/16] max-w-[380px]" : "aspect-[4/5]"}`}>
            {p.videoUrl ? (
              <video src={p.videoUrl} poster={p.imageUrl ?? undefined} controls playsInline className="h-full w-full bg-black object-contain" />
            ) : p.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.imageUrl} alt={p.topic} className="h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-center">
                <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-canvas via-white to-canvas" />
                <div className="relative flex flex-col items-center gap-3">
                  <IconSparkles size={26} className="text-primary" />
                  {p.visualStatus === "failed" || locked ? (
                    <>
                      <span className="text-sm font-medium text-ink-2">{p.visualStatus === "failed" ? (p.format === "video" ? "Видеото не стана" : "Визията не стана") : "Няма визия"}</span>
                      {p.visualError && <span className="max-w-xs text-xs text-danger">{p.visualError}</span>}
                    </>
                  ) : !mayDraw ? (
                    <>
                      <span className="max-w-[240px] text-sm font-medium text-ink-2">{access.plan ? "Рисува се с началото на следващия платен месец" : "Рисува се, щом изберете план"}</span>
                      <Link href="/dashboard/billing" className="press rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover">
                        Абонамент
                      </Link>
                    </>
                  ) : (
                    <PostWorker businessId={b.id} postId={p.id} video={p.format === "video"} />
                  )}
                </div>
              </div>
            )}
          </div>
          {!locked && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {mayDraw && <VisualAgain businessId={b.id} postId={p.id} label={p.format === "video" ? (p.videoUrl ? "Ново видео" : "Направи видеото") : p.imageUrl ? "Нова визия" : "Нарисувай визията"} />}
              {(p.videoUrl || p.imageUrl) && (
                <a href={p.videoUrl ?? p.imageUrl ?? undefined} download className={btnGhostCls}>
                  Свали
                </a>
              )}
            </div>
          )}
          {heroNote?.error && <p className="mt-3 text-xs text-muted">Без снимка от AI ({heroNote.error}). Визията е с думи и цвета на бранда.</p>}
        </div>

        <div className="space-y-6">
          <div>
            <div className="text-[13px] font-medium text-subtle first-letter:uppercase">{when}</div>
            <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink">{p.topic || "Публикация"}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-canvas px-3 py-1 font-medium text-ink-2">{STATUS[p.status] ?? p.status}</span>
              {p.pillar && <span className="rounded-full bg-canvas px-3 py-1 text-muted">{p.pillar}</span>}
            </div>
            {p.error && <p className="mt-3 text-sm text-danger">{p.error}</p>}
            {results.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {results.map((r) => (
                  <li key={r.kind + r.name}>
                    {r.status === "published" && r.url ? (
                      <a href={r.url} target="_blank" rel="noreferrer" className="font-medium text-primary-ink">
                        Виж в {networkLabel(r.kind)} ({r.name}) →
                      </a>
                    ) : (
                      <span className={r.status === "published" ? "text-success" : "text-danger"}>
                        {networkLabel(r.kind)} ({r.name}): {r.status === "published" ? "публикувана" : r.error}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {passed && <p className="mt-3 text-sm text-warn">Датата мина. Щом я одобрите, публикацията отива в следващия свободен ден.</p>}
          </div>

          {p.status === "published" && (
            <Card title="Как се приема">
              <Counts likes={numbers.likes} comments={numbers.comments} views={numbers.views} known={numbers.measured} className="!text-[17px]" />
              <ActionForm action={similarPost} submit="Още като тази" pendingText="AI пише…" className="mt-5" buttonClass={btnGhostCls}>
                <input type="hidden" name="id" value={p.id} />
              </ActionForm>
            </Card>
          )}

          {!locked && (
            <div className="flex flex-wrap gap-2">
              {p.status !== "approved" && (
                <form action={setPostStatus}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="status" value="approved" />
                  <button className={btnCls}>Одобри</button>
                </form>
              )}
              {p.status === "approved" && (
                <form action={setPostStatus}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="status" value="draft" />
                  <button className={btnGhostCls}>Задръж</button>
                </form>
              )}
              {p.status !== "skipped" && (
                <form action={setPostStatus}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="status" value="skipped" />
                  <button className={btnDangerCls}>Махни от плана</button>
                </form>
              )}
            </div>
          )}

          <Card title="Текст на публикацията">
            <ActionForm action={updatePlanPost} submit="Запази" className="space-y-3" buttonClass={btnGhostCls}>
              <input type="hidden" name="id" value={p.id} />
              <textarea name="caption" defaultValue={p.caption} rows={8} disabled={locked} className={`${inputCls} resize-y leading-relaxed`} />
              <div className="grid grid-cols-2 gap-3">
                <input name="date" type="date" defaultValue={date} disabled={locked} className={inputCls} />
                <input name="time" type="time" defaultValue={time} disabled={locked} className={inputCls} />
              </div>
            </ActionForm>
          </Card>

          {spec && !locked && p.format !== "video" && (
            <Card title="Думите върху визията">
              <ActionForm action={redrawPlanVisual} submit="Пречертай визията" pendingText="Чертая…" className="space-y-3" buttonClass={btnGhostCls}>
                <input type="hidden" name="id" value={p.id} />
                <label className="block text-sm">
                  <span className="mb-1.5 block text-muted">Заглавие (думите между *звездички* излизат в цвета на бранда)</span>
                  <input name="headline" defaultValue={spec.headline} className={inputCls} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block text-muted">Подзаглавие</span>
                  <input name="sub" defaultValue={spec.sub} className={inputCls} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block text-muted">Бутон</span>
                  <input name="cta" defaultValue={spec.cta} className={inputCls} />
                </label>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
