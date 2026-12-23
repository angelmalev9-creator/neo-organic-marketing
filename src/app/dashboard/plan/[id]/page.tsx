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
import { NetworkLogo, networkLabel } from "@/components/network-logo";
import { postNumbers } from "@/lib/plan-math";
import { VisualAgain } from "@/components/plan/visual-again";
import { PostWorker } from "@/components/plan/post-worker";
import { IconArrowLeft } from "@/components/icons";
import { btnCls, btnGhostCls, btnSmCls, Card, inputCls, panelCls } from "@/components/ui";

export const maxDuration = 300;

const STATUS: Record<string, { label: string; dot: string }> = {
  draft: { label: "Чака одобрение", dot: "bg-primary" },
  approved: { label: "Одобрена, излиза сама в своя час", dot: "bg-success" },
  publishing: { label: "Публикува се", dot: "bg-success" },
  published: { label: "Публикувана", dot: "bg-success" },
  failed: { label: "Не излезе", dot: "bg-danger" },
  skipped: { label: "Махната от плана", dot: "bg-subtle" },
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

  const st = STATUS[p.status] ?? { label: p.status, dot: "bg-subtle" };
  return (
    <>
      <Link href="/dashboard" className="press -ml-1.5 mb-3 inline-flex h-10 items-center gap-1.5 rounded-[9px] px-1.5 text-[15px] font-medium text-ink-2 hover:text-ink">
        <IconArrowLeft size={18} />
        План
      </Link>
      <div className="grid gap-x-9 gap-y-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        {/* ---------------- what it is and where it stands ---------------- */}
        <header className="lg:col-start-2 lg:row-start-1">
          <h1 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink md:text-[28px]">{p.topic || "Публикация"}</h1>
          <p className="mt-1.5 text-[15px] text-muted first-letter:uppercase">
            {when}
            {p.format === "video" && ", видео"}
          </p>
          <p className="mt-2 flex items-center gap-2 text-[15px] font-medium text-ink">
            <span className={`h-2 w-2 rounded-full ${st.dot}`} />
            {st.label}
          </p>
          {passed && <p className="mt-2 text-[14.5px] leading-snug text-muted">Датата мина. Щом я одобрите, минава на първия свободен ден.</p>}
          {p.error && <p className="mt-3 rounded-[10px] bg-danger-soft px-3.5 py-2.5 text-[14.5px] leading-snug text-danger">{p.error}</p>}
          {!locked && (
            <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 border-t border-edge bg-white px-4 py-2.5 md:static md:z-auto md:mt-5 md:border-0 md:bg-transparent md:p-0">
              <div className="flex gap-2.5">
                {p.status !== "skipped" && (
                  <form action={setPostStatus} className="flex-1 md:flex-none">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="status" value="skipped" />
                    <button className={`${btnGhostCls} w-full`}>Махни</button>
                  </form>
                )}
                {p.status === "approved" ? (
                  <form action={setPostStatus} className="flex-1 md:flex-none">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="status" value="draft" />
                    <button className={`${btnGhostCls} w-full`}>Задръж</button>
                  </form>
                ) : (
                  <form action={setPostStatus} className="flex-1 md:flex-none">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="status" value="approved" />
                    <button className={`${btnCls} w-full`}>{p.status === "failed" ? "Опитай пак" : p.status === "skipped" ? "Върни и одобри" : "Одобри"}</button>
                  </form>
                )}
              </div>
            </div>
          )}
        </header>

        {/* ---------------- the visual ---------------- */}
        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <div className={`relative overflow-hidden rounded-[14px] border border-edge bg-white ${p.format === "video" ? "mx-auto aspect-[9/16] max-w-[320px] lg:max-w-none" : "aspect-[4/5]"}`}>
            {p.videoUrl ? (
              <video src={p.videoUrl} poster={p.imageUrl ?? undefined} controls playsInline className="h-full w-full bg-black object-contain" />
            ) : p.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.imageUrl} alt={p.topic} className="h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 grid place-items-center p-6 text-center">
                {p.visualStatus === "failed" || locked ? (
                  <div>
                    <p className="text-[15px] font-medium text-ink">{p.visualStatus === "failed" ? (p.format === "video" ? "Видеото не стана" : "Визията не стана") : "Няма визия"}</p>
                    {p.visualError && <p className="mt-1.5 max-w-xs text-[14px] text-muted">{p.visualError}</p>}
                  </div>
                ) : !mayDraw ? (
                  <div>
                    <p className="mx-auto max-w-[240px] text-[15px] font-medium leading-snug text-ink">{access.plan ? "Визията се прави с началото на следващия платен месец" : "Визията се прави, щом изберете план"}</p>
                    <Link href="/dashboard/billing" className={`${btnCls} mt-4`}>
                      Абонамент
                    </Link>
                  </div>
                ) : (
                  <PostWorker businessId={b.id} postId={p.id} video={p.format === "video"} />
                )}
              </div>
            )}
          </div>
          {!locked && (
            <div className="mt-3 flex flex-wrap items-start gap-2.5">
              {mayDraw && <VisualAgain businessId={b.id} postId={p.id} label={p.format === "video" ? (p.videoUrl ? "Ново видео" : "Направи видеото") : p.imageUrl ? "Друга визия" : "Направи визията"} />}
              {(p.videoUrl || p.imageUrl) && (
                <a href={p.videoUrl ?? p.imageUrl ?? undefined} download className={btnGhostCls}>
                  Изтегли
                </a>
              )}
            </div>
          )}
          {heroNote?.error && <p className="mt-3 text-[14px] leading-snug text-muted">Снимката не стана, затова визията е само с текст и цвета на бранда. Пробвайте „Друга визия“.</p>}
        </div>

        {/* ---------------- everything that can be read or changed ---------------- */}
        <div className="space-y-4 lg:col-start-2 lg:row-start-2">
          {results.length > 0 && (
            <ul className={`${panelCls} divide-y divide-edge`}>
              {results.map((r) => (
                <li key={r.kind + r.name} className="flex items-center gap-3 px-4 py-3">
                  <NetworkLogo kind={r.kind} size={26} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-ink">{r.name}</span>
                    <span className={`block text-[14px] leading-snug ${r.status === "published" ? "text-muted" : "text-danger"}`}>{r.status === "published" ? `Публикувана в ${networkLabel(r.kind)}` : r.error}</span>
                  </span>
                  {r.status === "published" && r.url && (
                    <a href={r.url} target="_blank" rel="noreferrer" className={btnSmCls}>
                      Отвори
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}

          {p.status === "published" && (
            <Card title="Резултат">
              {numbers.measured ? (
                <dl className="grid grid-cols-3 gap-3">
                  {(
                    [
                      ["Харесвания", numbers.likes],
                      ["Коментари", numbers.comments],
                      ["Гледания", numbers.views],
                    ] as const
                  ).map(([label, n]) => (
                    <div key={label}>
                      <dt className="text-[13.5px] text-muted">{label}</dt>
                      <dd className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-ink">{n.toLocaleString("bg-BG")}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-[15px] leading-snug text-muted">Числата идват от мрежата до няколко часа след публикуването.</p>
              )}
              <ActionForm action={similarPost} submit="Направи подобна" pendingText="Пише се…" className="mt-4" buttonClass={btnGhostCls}>
                <input type="hidden" name="id" value={p.id} />
              </ActionForm>
            </Card>
          )}

          {locked ? (
            <Card title="Текст">
              <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-2">{p.caption}</p>
            </Card>
          ) : (
            <Card title="Текст и час">
              <ActionForm action={updatePlanPost} submit="Запази" className="space-y-3" buttonClass={btnGhostCls}>
                <input type="hidden" name="id" value={p.id} />
                <textarea name="caption" aria-label="Текст на публикацията" defaultValue={p.caption} rows={9} className={`${inputCls} resize-y leading-relaxed`} />
                <div className="grid grid-cols-2 gap-3">
                  <input name="date" type="date" aria-label="Дата" defaultValue={date} className={inputCls} />
                  <input name="time" type="time" aria-label="Час" defaultValue={time} className={inputCls} />
                </div>
              </ActionForm>
            </Card>
          )}

          {spec && !locked && p.format !== "video" && (
            <Card title="Думите върху визията">
              <ActionForm action={redrawPlanVisual} submit="Приложи" pendingText="Прилага се…" className="space-y-3.5" buttonClass={btnGhostCls}>
                <input type="hidden" name="id" value={p.id} />
                <Field label="Заглавие" hint="Думите между * излизат в цвета на бранда.">
                  <input name="headline" defaultValue={spec.headline} className={inputCls} />
                </Field>
                <Field label="Подзаглавие">
                  <input name="sub" defaultValue={spec.sub} className={inputCls} />
                </Field>
                <Field label="Бутон">
                  <input name="cta" defaultValue={spec.cta} className={inputCls} />
                </Field>
              </ActionForm>
            </Card>
          )}
          {/* Room for the buttons fixed over the tabs on phones. */}
          {!locked && <div className="h-12 md:hidden" />}
        </div>
      </div>
    </>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[13.5px] text-muted">{hint}</span>}
    </label>
  );
}
