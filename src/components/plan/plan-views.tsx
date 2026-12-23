"use client";
import { useState, type ReactNode } from "react";

/**
 * The plan's views. Until one is chosen, phones open on the list and wider screens on the calendar;
 * both are in the page, so the choice is made by the screen and nothing jumps.
 */
export function PlanViews({ upcoming, published, calendar, counts }: { upcoming: ReactNode; published: ReactNode; calendar: ReactNode; counts: { upcoming: number; published: number } }) {
  const [view, setView] = useState<"auto" | "calendar" | "upcoming" | "published">("auto");
  const tab = (id: "calendar" | "upcoming" | "published", label: string, n?: number) => {
    const on = view === id;
    // "auto" is the list on phones and the calendar on wider screens.
    const auto = view === "auto" ? (id === "calendar" ? "md:bg-white md:text-ink md:shadow-[0_1px_2px_rgb(0_0_0/0.12)]" : id === "upcoming" ? "max-md:bg-white max-md:text-ink max-md:shadow-[0_1px_2px_rgb(0_0_0/0.12)]" : "") : "";
    return (
      <button type="button" role="tab" aria-selected={on} onClick={() => setView(id)} className={`h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] px-3 text-[14.5px] font-medium md:flex-none md:px-4 ${id === "calendar" ? "hidden md:flex" : "flex"} ${on ? "bg-white text-ink shadow-[0_1px_2px_rgb(0_0_0/0.12)]" : "text-muted hover:text-ink"} ${auto}`}>
        {label}
        {n !== undefined && n > 0 && <span className="text-[13px] tabular-nums text-muted">{n}</span>}
      </button>
    );
  };
  return (
    <div>
      <div role="tablist" aria-label="Изглед на плана" className="mb-5 flex rounded-[11px] bg-black/[0.06] p-[3px] md:inline-flex">
        {tab("calendar", "Календар")}
        {tab("upcoming", "Предстоящи", counts.upcoming)}
        {tab("published", "Публикувани", counts.published)}
      </div>
      <div className={view === "calendar" ? "hidden md:block" : view === "auto" ? "hidden md:block" : "hidden"}>{calendar}</div>
      <div className={view === "upcoming" || view === "calendar" ? (view === "calendar" ? "md:hidden" : "") : view === "auto" ? "md:hidden" : "hidden"}>{upcoming}</div>
      <div className={view === "published" ? "" : "hidden"}>{published}</div>
    </div>
  );
}
