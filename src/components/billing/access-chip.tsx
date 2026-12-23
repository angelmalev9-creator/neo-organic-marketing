"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { daysText } from "@/lib/plans";
import { TRIAL_DAYS } from "@/lib/trial";

export type ChipState = { state: "free" | "trial" | "trialing" | "active" | "past_due" | "ended"; daysLeft: number; plan: string | null; mode: "off" | "test" | "live" };

const line = (c: ChipState) =>
  c.state === "trial"
    ? { t: `Остават ${daysText(c.daysLeft)}`, s: "от пробния период" }
    : c.state === "ended"
      ? { t: "Планът е спрян", s: "Всичко е запазено" }
      : c.state === "past_due"
        ? { t: "Плащането не мина", s: "Планът още работи" }
        : { t: c.plan ? `План „${c.plan}“` : "Абонамент", s: c.mode === "off" ? "свържете Stripe" : c.mode === "test" ? "тестов режим" : c.plan ? "активен" : "за вас е безплатно" };

/** The subscription at a glance: in the sidebar, and as a small pill in the phone's header. */
export function AccessChip({ chip, small = false }: { chip: ChipState; small?: boolean }) {
  const on = usePathname().startsWith("/dashboard/billing");
  const urgent = chip.state === "ended" || chip.state === "past_due" || (chip.state === "trial" && chip.daysLeft <= 3);
  if (small)
    return (
      <Link href="/dashboard/billing" className={`press whitespace-nowrap rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${urgent ? "bg-primary text-on-primary" : "bg-white text-ink-2 ring-1 ring-line"}`}>
        {chip.state === "trial" ? (
          <>
            <span className="max-[359px]:hidden">Остават </span>
            {daysText(chip.daysLeft)}
          </>
        ) : chip.state === "ended" ? (
          "Избери план"
        ) : chip.state === "past_due" ? (
          <>
            Обнови<span className="max-[359px]:hidden"> картата</span>
          </>
        ) : (
          <>
            <span className="min-[360px]:hidden">Плащане</span>
            <span className="max-[359px]:hidden">Абонамент</span>
          </>
        )}
      </Link>
    );
  const { t, s } = line(chip);
  return (
    <Link href="/dashboard/billing" aria-current={on ? "page" : undefined} className={`press block rounded-[18px] p-3.5 ${urgent ? "bg-primary-soft ring-1 ring-primary/30" : on ? "bg-white shadow-card ring-1 ring-black/[0.04]" : "bg-white/60 ring-1 ring-black/[0.05] hover:bg-white"}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[14px] font-semibold text-ink">{t}</span>
        {(chip.state === "trial" || urgent) && <span className="shrink-0 text-[12px] font-semibold text-primary-ink">{chip.state === "past_due" ? "Обнови" : "Избери план"}</span>}
      </div>
      <div className="mt-0.5 text-[12px] text-muted">{s}</div>
      {chip.state === "trial" && (
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[0.07]">
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, Math.min(100, (chip.daysLeft / TRIAL_DAYS) * 100))}%` }} />
        </div>
      )}
    </Link>
  );
}

/** One line over every page when something needs the owner, except where the page itself says it. */
export function AccessBanner({ chip }: { chip: ChipState }) {
  const path = usePathname();
  if (path.startsWith("/dashboard/billing") || (chip.state === "ended" && path === "/dashboard")) return null;
  const text =
    chip.state === "past_due"
      ? "Плащането не мина. Обновете картата, за да не спре планът."
      : chip.state === "ended"
        ? "Планът е спрян и нищо не излиза. Всичко ви е запазено."
        : chip.state === "trial" && chip.daysLeft <= 3
          ? `Пробният период свършва ${chip.daysLeft === 1 ? "до 24 часа" : `след ${daysText(chip.daysLeft)}`}. Изберете план, за да не спрат публикациите.`
          : "";
  if (!text) return null;
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary-soft px-5 py-3.5 ring-1 ring-primary/25">
      <span className="text-[14.5px] font-medium text-ink">{text}</span>
      <Link href="/dashboard/billing" className="press rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover">
        {chip.state === "past_due" ? "Обнови картата" : "Избери план"}
      </Link>
    </div>
  );
}

/** Coming back from Stripe with the browser's Back button shows the page as it was left, with a waiting button: load it again. */
export function FreshOnBack() {
  useEffect(() => {
    const on = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", on);
    return () => window.removeEventListener("pageshow", on);
  }, []);
  return null;
}
