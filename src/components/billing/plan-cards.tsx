import type { ReactNode } from "react";
import { IconCheck } from "@/components/icons";
import { euro, PLAN_LIST, type PlanId, type PlanInfo } from "@/lib/plans";

/** The two plans side by side. `action` draws the button under each one. */
export function PlanCards({ current = null, action, note }: { current?: PlanId | null; action: (p: PlanInfo, dark: boolean) => ReactNode; note?: (p: PlanInfo) => ReactNode }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {PLAN_LIST.map((p) => {
        const dark = p.id === "daily";
        return (
          <div key={p.id} className={`flex flex-col rounded-[16px] p-5 sm:p-7 ${dark ? "bg-ink text-white" : "border border-edge bg-white text-ink"}`}>
            <div className="flex min-h-7 items-start justify-between gap-3">
              <h3 className="text-[20px] font-semibold tracking-tight">{p.name}</h3>
              {current === p.id && <span className={`shrink-0 rounded-[7px] px-2.5 py-1 text-[13px] font-semibold ${dark ? "bg-white/15 text-white" : "bg-primary-soft text-primary-ink"}`}>Вашият план</span>}
            </div>
            <p className={`mt-0.5 text-[15px] ${dark ? "text-white/70" : "text-muted"}`}>{p.tagline}</p>
            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-[40px] font-semibold leading-none tracking-[-0.035em] tabular-nums sm:text-[44px]">{euro(p.cents)}</span>
              <span className={`text-[15px] ${dark ? "text-white/70" : "text-muted"}`}>на месец</span>
            </div>
            <ul className="mt-6 flex-1 space-y-2.5">
              {p.points.map((t) => (
                <li key={t} className="flex items-start gap-3 text-[15px] leading-snug">
                  <IconCheck size={18} className={`mt-px shrink-0 ${dark ? "text-primary" : "text-primary-ink"}`} />
                  <span className={dark ? "text-white/90" : "text-ink-2"}>{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6">{action(p, dark)}</div>
            {note && <div className={`mt-2.5 text-center text-[14px] ${dark ? "text-white/60" : "text-muted"}`}>{note(p)}</div>}
          </div>
        );
      })}
    </div>
  );
}
