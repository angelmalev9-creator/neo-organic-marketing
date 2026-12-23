import { openPortal, startCheckout } from "@/app/actions/billing";
import { ActionForm } from "@/components/action-form";
import { euro, type Access } from "@/lib/plans";
import { PlanCards } from "./plan-cards";

export const day = (d: Date, timeZone = "Europe/Sofia") => new Intl.DateTimeFormat("bg-BG", { timeZone, day: "numeric", month: "long" }).format(d);

/** Whether the first payment can wait for the end of the free days (Stripe needs two days' notice). */
export const paysLater = (a: Access, now = new Date()) => a.state === "trial" && !!a.trialEndsAt && a.trialEndsAt.getTime() - now.getTime() > 49 * 3600_000;

const wide = "press flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-[15.5px] font-semibold disabled:pointer-events-none disabled:opacity-60";
const orange = `${wide} bg-primary text-on-primary hover:bg-primary-hover`;
const quiet = (dark: boolean) => `${wide} ${dark ? "bg-white/12 text-white ring-1 ring-white/20 hover:bg-white/20" : "bg-white text-ink ring-1 ring-line-strong hover:bg-canvas"}`;

/** The two plans with their buttons: pay for one, or change the one that runs. */
export function ChoosePlan({ businessId, access, timezone }: { businessId: string; access: Access; timezone: string }) {
  const later = paysLater(access);
  const has = access.plan;
  return (
    <PlanCards
      current={has}
      action={(p, dark) =>
        has ? (
          <ActionForm action={openPortal} submit={has === p.id ? "Карта, фактури и отказ" : `Мини на „${p.name}“`} pendingText="Отваря се…" buttonClass={has === "basic" && p.id === "daily" ? orange : quiet(dark)}>
            <input type="hidden" name="businessId" value={businessId} />
          </ActionForm>
        ) : (
          <ActionForm action={startCheckout} submit={`Избери „${p.name}“`} pendingText="Отваря се…" buttonClass={orange}>
            <input type="hidden" name="businessId" value={businessId} />
            <input type="hidden" name="plan" value={p.id} />
          </ActionForm>
        )
      }
      note={(p) => (has ? null : later ? `Днес не плащате. Първите ${euro(p.cents)} са на ${day(access.trialEndsAt!, timezone)}.` : "Отказвате по всяко време.")}
    />
  );
}
