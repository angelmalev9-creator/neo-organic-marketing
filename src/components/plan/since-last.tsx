"use client";
import { useEffect, useState } from "react";

type Totals = { likes: number; comments: number; views: number };
type Seen = { at: number; now: Totals; prev: Totals | null };

const VISIT = 30 * 60_000; // a reload within half an hour is the same visit
const part = (n: number, one: string, many: string) => (n > 0 ? `+${n.toLocaleString("bg-BG")} ${n === 1 ? one : many}` : "");

/** What the posts gained since the owner last looked, remembered in this browser only. */
export function SinceLast({ businessId, totals }: { businessId: string; totals: Totals }) {
  const [prev, setPrev] = useState<Totals | null>(null);
  const { likes, comments, views } = totals;
  useEffect(() => {
    const key = `neo:seen:${businessId}`;
    const current = { likes, comments, views };
    try {
      const seen = JSON.parse(localStorage.getItem(key) ?? "null") as Seen | null;
      const same = !!seen && Date.now() - seen.at < VISIT;
      const before = seen ? (same ? seen.prev : seen.now) : null;
      setPrev(before);
      localStorage.setItem(key, JSON.stringify({ at: same ? seen.at : Date.now(), now: current, prev: before } satisfies Seen));
    } catch {
      // No storage in this browser: the line is simply not shown.
    }
  }, [businessId, likes, comments, views]);
  if (!prev) return null;
  const gained = [part(likes - prev.likes, "харесване", "харесвания"), part(comments - prev.comments, "коментар", "коментара"), part(views - prev.views, "гледане", "гледания")].filter(Boolean);
  if (!gained.length) return null;
  return (
    <p className="inline-flex animate-pop-in flex-wrap items-center gap-x-1.5 rounded-full bg-success-soft px-3.5 py-1.5 text-[13px] font-medium text-success">
      Откакто бяхте тук: {gained.join(", ")}
    </p>
  );
}
