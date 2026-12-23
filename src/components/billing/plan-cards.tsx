import type { ReactNode } from "react";
import { IconCheck } from "@/components/icons";
import { euro, PLAN_LIST, type PlanId, type PlanInfo } from "@/lib/plans";

/** The two plans side by side. `action` draws the button under each one. */
export function PlanCards({ current = null, action, note }: { current?: PlanId | null; action: (p: PlanInfo, dark: boolean) => ReactNode; note?: (p: PlanInfo) => ReactNode }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {PLAN_LIST.map((p) => {
        const dark = p.id === "daily";
        return (
          <div key={p.id} className={`relative flex flex-col overflow-hidden rounded-[28px] p-7 sm:p-8 ${dark ? "bg-ink text-white shadow-float" : "bg-surface text-ink shadow-card ring-1 ring-black/[0.05]"}`}>
            {dark && <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 bg-[radial-gradient(closest-side,rgb(254_95_4/0.45),transparent)]" />}
            <div className="relative flex min-h-7 items-start justify-between gap-3">
              <h3 className="text-[20px] font-semibold tracking-tight">{p.name}</h3>
              {current === p.id && <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${dark ? "bg-white/15 text-white" : "bg-primary-soft text-primary-ink"}`}>Вашият план</span>}
            </div>
            <p className={`relative mt-1 text-[14px] ${dark ? "text-white/70" : "text-muted"}`}>{p.tagline}</p>
            <div className="relative mt-6 flex items-baseline gap-2">
              <span className="text-[44px] font-semibold leading-none tracking-[-0.04em] tabular-nums sm:text-[52px]">{euro(p.cents)}</span>
              <span className={`text-[15px] ${dark ? "text-white/70" : "text-muted"}`}>на месец</span>
            </div>
            <ul className="relative mt-7 flex-1 space-y-3">
              {p.points.map((t) => (
                <li key={t} className="flex items-start gap-3 text-[15px] leading-snug">
                  <IconCheck size={18} className={`mt-px shrink-0 ${dark ? "text-primary" : "text-primary-ink"}`} />
                  <span className={dark ? "text-white/90" : "text-ink-2"}>{t}</span>
                </li>
              ))}
            </ul>
            <div className="relative mt-8">{action(p, dark)}</div>
            {note && <div className={`relative mt-3 text-center text-[13px] ${dark ? "text-white/60" : "text-muted"}`}>{note(p)}</div>}
          </div>
        );
      })}
    </div>
  );
}
