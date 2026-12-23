"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { IconCard } from "@/components/icons";
import { daysText } from "@/lib/plans";
import { TRIAL_DAYS } from "@/lib/trial";

export type ChipState = { state: "free" | "trial" | "trialing" | "active" | "past_due" | "ended"; daysLeft: number; plan: string | null; mode: "off" | "test" | "live" };

const line = (c: ChipState) =>
  c.state === "trial"
    ? `Остават ${daysText(c.daysLeft)} от пробния период`
    : c.state === "ended"
      ? "Планът е спрян"
      : c.state === "past_due"
        ? "Плащането не мина"
        : c.plan
          ? `План „${c.plan}“`
          : c.mode === "off"
            ? "Свържете Stripe"
            : c.mode === "test"
              ? "Тестов режим"
              : "За вас е безплатно";

const urgentNow = (c: ChipState) => c.state === "ended" || c.state === "past_due" || (c.state === "trial" && c.daysLeft <= 3);

/** The subscription at a glance: a row at the foot of the sidebar, a small button in the phone's header. */
export function AccessChip({ chip, small = false }: { chip: ChipState; small?: boolean }) {
  const on = usePathname().startsWith("/dashboard/billing");
  const urgent = urgentNow(chip);
  if (small) {
    // A paid plan needs no reminder; it is in the menu.
    if (chip.mode === "live" && (chip.state === "active" || chip.state === "trialing" || chip.state === "free")) return null;
    const text = chip.state === "trial" ? `Още ${daysText(chip.daysLeft)}` : chip.state === "ended" ? "Избери план" : chip.state === "past_due" ? "Обнови карта" : "Абонамент";
    return (
      <Link href="/dashboard/billing" className={`press shrink-0 whitespace-nowrap rounded-[9px] px-3 py-1.5 text-[13.5px] font-semibold ${urgent ? "bg-primary text-on-primary" : "border border-edge text-ink"}`}>
        {text}
      </Link>
    );
  }
  return (
    <Link href="/dashboard/billing" aria-current={on ? "page" : undefined} className={`block rounded-[10px] px-3 py-2.5 ${urgent ? "bg-primary-soft" : on ? "bg-canvas" : "hover:bg-canvas/70"}`}>
      <span className="flex items-center gap-3 text-[14.5px] font-medium text-ink-2">
        <IconCard size={19} className={on || urgent ? "text-primary" : "text-muted"} />
        <span className={on ? "font-semibold text-ink" : ""}>Абонамент</span>
      </span>
      <span className={`mt-0.5 block pl-[31px] text-[13px] ${urgent ? "font-medium text-primary-ink" : "text-muted"}`}>{line(chip)}</span>
      {chip.state === "trial" && (
        <span className="ml-[31px] mt-2 block h-1 overflow-hidden rounded-full bg-black/[0.08]">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(4, Math.min(100, (chip.daysLeft / TRIAL_DAYS) * 100))}%` }} />
        </span>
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
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-[14px] border border-primary/25 bg-primary-soft px-4 py-3">
      <span className="text-[14.5px] font-medium text-ink">{text}</span>
      <Link href="/dashboard/billing" className="press rounded-[9px] bg-primary px-3.5 py-2 text-[14px] font-semibold text-on-primary hover:bg-primary-hover">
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
