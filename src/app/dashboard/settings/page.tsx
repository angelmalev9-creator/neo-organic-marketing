import Link from "next/link";
import { eq } from "drizzle-orm";
import { savePlanSettings } from "@/app/actions/plan";
import { ActionForm } from "@/components/action-form";
import { NetworkLogo } from "@/components/network-logo";
import { PlanRunner } from "@/components/plan/plan-runner";
import { Card, inputCls, PageHeader, selectCls } from "@/components/ui";
import { accessFor } from "@/lib/billing";
import { requireBusiness } from "@/lib/business";
import { db, schema } from "@/lib/db";
import { PLAN_KINDS } from "@/lib/plan";
import { PLANS } from "@/lib/plans";

export const maxDuration = 300;

/** How often, when and where the plan publishes, and the month after it. */
export default async function SettingsPage() {
  const { business: b } = await requireBusiness();
  const access = await accessFor(b.id);
  const conns = (await db.select().from(schema.connections).where(eq(schema.connections.businessId, b.id))).filter((c) => PLAN_KINDS.includes(c.kind) && c.enabled);
  const { postsPerWeek, videosPerWeek } = access.limits;
  const chosen = new Set(b.planNetworks ?? []);
  const basic = access.plan === "basic" && access.mode === "live";
  return (
    <div className="max-w-[640px]">
      <PageHeader title="Настройки на плана" subtitle="Важат за следващия месец. Вече написаните публикации не се променят." />
      <Card className="mb-5">
        <ActionForm action={savePlanSettings} submit="Запази" className="space-y-5">
          <input type="hidden" name="businessId" value={b.id} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Публикации">
              <select name="postsPerWeek" defaultValue={String(Math.min(b.planPostsPerWeek, postsPerWeek))} className={`${selectCls} w-full`}>
                {[1, 2, 3, 4, 5, 6, 7]
                  .filter((n) => n <= postsPerWeek)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n === 7 ? "всеки ден" : `${n} на седмица`}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="От тях видеа">
              <select name="videosPerWeek" defaultValue={String(Math.min(b.planVideosPerWeek, videosPerWeek))} className={`${selectCls} w-full`}>
                {[0, 1, 2, 3]
                  .filter((n) => n <= videosPerWeek)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? "без видеа" : `${n} на седмица`}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Час">
              <input name="time" type="time" defaultValue={b.planTime} className={inputCls} />
            </Field>
          </div>
          {basic && (
            <p className="text-[14px] text-muted">
              Планът „{PLANS.basic.name}“ включва до {PLANS.basic.limits.postsPerWeek} публикации и {PLANS.basic.limits.videosPerWeek} видео на седмица.{" "}
              <Link href="/dashboard/billing" className="font-medium text-primary-ink underline underline-offset-2">
                Мини на „{PLANS.daily.name}“
              </Link>
            </p>
          )}
          {conns.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-[14px] font-medium text-ink-2">Къде излизат</legend>
              <div className="divide-y divide-edge rounded-[10px] border border-edge">
                {conns.map((c) => (
                  <label key={c.id} className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 text-[15px]">
                    <NetworkLogo kind={c.kind} size={24} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-ink">{c.name}</span>
                      {c.kind === "youtube" && <span className="block text-[13px] text-muted">само видеата</span>}
                    </span>
                    <input type="checkbox" name="target" value={c.id} defaultChecked={chosen.size ? chosen.has(c.id) : true} className="h-5 w-5 shrink-0" />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <label className="flex cursor-pointer items-start gap-3 text-[15px]">
            <input type="checkbox" name="autoApprove" defaultChecked={b.planAutoApprove} className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              <span className="font-medium text-ink">Публикувай без одобрение</span>
              <span className="mt-0.5 block text-[14px] leading-snug text-muted">Новите месеци излизат направо. Пак можете да спрете всяка публикация преди часа ѝ.</span>
            </span>
          </label>
        </ActionForm>
      </Card>
      {b.brand && access.allowed && (
        <Card title="Следващият месец">
          <p className="mb-4 text-[15px] leading-relaxed text-muted">Пише се сам седмица преди края на плана{b.planAutoApprove ? "." : " и чака одобрение."} Можете да го добавите и сега.</p>
          <PlanRunner businessId={b.id} steps={["create"]} label="Добави следващия месец" quiet />
        </Card>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-ink-2">{label}</span>
      {children}
    </label>
  );
}
