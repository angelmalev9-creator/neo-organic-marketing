import type { Business, PlanResult } from "./db/schema";
import { localDate, zonedInstant } from "./schedule";

// The plan's dates and numbers: pure functions, no database and no network.

// Posting days for a number of posts a week (0 = Sunday).
const DAY_SETS: Record<number, number[]> = { 1: [3], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };

/** The dashboard looks this far back; older posts that were never approved are left alone. */
export const planSince = (now = new Date()) => new Date(now.getTime() - 21 * 86400_000);

type SlotBiz = Pick<Business, "planPostsPerWeek" | "planTime" | "timezone">;

const planHour = (biz: SlotBiz) => (/^([01]?\d|2[0-3]):([0-5]\d)$/.test(biz.planTime) ? biz.planTime : "10:00").split(":").map(Number);

/** The publishing times of the next `days` days after `from`, in the business's time zone. */
export function planSlots(biz: SlotBiz, from: Date, days = 30): Date[] {
  const perWeek = Math.min(7, Math.max(1, Math.round(biz.planPostsPerWeek || 4)));
  const weekdays = DAY_SETS[perWeek];
  const [hh, mm] = planHour(biz);
  const start = localDate(from, biz.timezone);
  const out: Date[] = [];
  for (let i = 1; i <= days; i++) {
    const d = new Date(Date.UTC(start.y, start.m, start.d + i));
    if (!weekdays.includes(d.getUTCDay())) continue;
    const at = zonedInstant(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh + mm / 60, biz.timezone);
    if (at.getTime() > from.getTime() + 30 * 60_000) out.push(at);
  }
  return out;
}

export function dayKey(d: Date, timeZone: string) {
  const { y, m, d: day } = localDate(d, timeZone);
  return new Date(Date.UTC(y, m, day)).toISOString().slice(0, 10);
}

/**
 * The next `count` days that hold no post yet, at the plan's hour. Any weekday counts, so a post
 * whose date has passed goes out soon and not after the end of the month; never two on one day.
 */
export function freeDays(biz: SlotBiz, from: Date, taken: Date[], count: number): Date[] {
  const [hh, mm] = planHour(biz);
  const busy = new Set(taken.map((t) => dayKey(t, biz.timezone)));
  const start = localDate(from, biz.timezone);
  const out: Date[] = [];
  for (let i = 0; i < 400 && out.length < count; i++) {
    const d = new Date(Date.UTC(start.y, start.m, start.d + i));
    if (busy.has(d.toISOString().slice(0, 10))) continue;
    const at = zonedInstant(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hh + mm / 60, biz.timezone);
    // Half an hour of notice at least, so there is time to change your mind.
    if (at.getTime() > from.getTime() + 30 * 60_000) out.push(at);
  }
  return out;
}

/** The Monday of a date's week, as a key that sorts. */
export function weekKey(d: Date, timeZone: string) {
  const { y, m, d: day } = localDate(d, timeZone);
  const local = new Date(Date.UTC(y, m, day));
  return new Date(local.getTime() - ((local.getUTCDay() + 6) % 7) * 86400_000).toISOString().slice(0, 10);
}

/** Weeks in a row with at least one post out. The running week counts once it has one, and never breaks the row. */
export function weeksInARow(published: Date[], timeZone: string, now = new Date()) {
  const weeks = new Set(published.map((d) => weekKey(d, timeZone)));
  const back = (key: string) => new Date(new Date(key + "T00:00:00Z").getTime() - 7 * 86400_000).toISOString().slice(0, 10);
  let key = weekKey(now, timeZone);
  if (!weeks.has(key)) key = back(key);
  let n = 0;
  while (weeks.has(key)) {
    n++;
    key = back(key);
  }
  return n;
}

export type Numbers = { likes: number; comments: number; views: number; measured: boolean };

/** What the networks counted for one post, all its channels together. */
export function postNumbers(results: Record<string, PlanResult> | null | undefined): Numbers {
  const n: Numbers = { likes: 0, comments: 0, views: 0, measured: false };
  for (const r of Object.values(results ?? {})) {
    if (r.status !== "published") continue;
    if (r.likes != null || r.comments != null || r.views != null) n.measured = true;
    n.likes += r.likes ?? 0;
    n.comments += r.comments ?? 0;
    n.views += r.views ?? 0;
  }
  return n;
}

export const sumNumbers = (list: Numbers[]): Numbers =>
  list.reduce((a, b) => ({ likes: a.likes + b.likes, comments: a.comments + b.comments, views: a.views + b.views, measured: a.measured || b.measured }), { likes: 0, comments: 0, views: 0, measured: false });

/** How much people reacted: a comment takes more effort than a like. */
export const reaction = (n: Numbers) => n.likes + n.comments * 2;

/** Strongest first; views only decide between equal reactions (photos on Facebook often have none). */
export const byReaction = (a: Numbers, b: Numbers) => reaction(b) - reaction(a) || b.views - a.views;

/** New posts are counted often, older ones rarely. */
export function statsDue(publishedAt: Date, statsAt: string | undefined, now = new Date()) {
  const age = now.getTime() - publishedAt.getTime();
  if (age > 60 * 86400_000) return false;
  if (!statsAt) return true;
  const every = age < 3 * 86400_000 ? 3 : age < 14 * 86400_000 ? 12 : 48;
  return now.getTime() - new Date(statsAt).getTime() >= every * 3600_000;
}

/** Enough measured posts to tell a strong one from chance. */
const ENOUGH = 5;

/** The posts AI should learn from: the strongest ones and, with enough of them, the weakest. */
export function lessons<T extends { numbers: Numbers }>(posts: T[]): { best: T[]; weak: T[] } {
  const measured = posts.filter((p) => p.numbers.measured);
  if (measured.length < ENOUGH) return { best: [], weak: [] };
  const sorted = [...measured].sort((a, b) => byReaction(a.numbers, b.numbers));
  const best = sorted.slice(0, 3).filter((p) => reaction(p.numbers) > 0);
  const weak = best.length && sorted.length >= ENOUGH + 3 ? sorted.slice(-2).filter((p) => reaction(p.numbers) < reaction(best[best.length - 1].numbers)) : [];
  return { best, weak };
}
