// Pure scheduling helpers: compute when a content item should run next.

export type ScheduleConfig = {
  scheduleMode: string; // per_day | interval
  perDay: number;
  intervalHours: number;
  windowStart: number; // local hour, 0-23
  windowEnd: number; // local hour, 1-24
};

/** Offset (ms) of a time zone from UTC at a given instant. */
export function tzOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Local calendar date (y, m, d) for an instant in a zone. */
export function localDate(date: Date, timeZone: string) {
  const local = new Date(date.getTime() + tzOffsetMs(date, timeZone));
  return { y: local.getUTCFullYear(), m: local.getUTCMonth(), d: local.getUTCDate() };
}

/** Instant for local wall-clock time (y, m, d, hour float) in a zone. */
export function zonedInstant(y: number, m: number, d: number, hour: number, timeZone: string): Date {
  const guess = Date.UTC(y, m, d, 0, 0, 0) + hour * 3600_000;
  const offset = tzOffsetMs(new Date(guess), timeZone);
  const first = guess - offset;
  // re-check offset at the corrected instant (DST edges)
  const offset2 = tzOffsetMs(new Date(first), timeZone);
  return new Date(guess - offset2);
}

function windowBounds(cfg: ScheduleConfig) {
  const start = Math.min(Math.max(cfg.windowStart, 0), 23);
  let end = Math.min(Math.max(cfg.windowEnd, 1), 24);
  if (end <= start) end = Math.min(start + 1, 24);
  return { start, end };
}

/** Slots (local hours) for a day in per_day mode, spread evenly through the window. */
export function dailySlots(cfg: ScheduleConfig): number[] {
  const { start, end } = windowBounds(cfg);
  const n = Math.max(1, Math.min(24, Math.round(cfg.perDay)));
  const span = end - start;
  if (n === 1) return [start + span / 2];
  return Array.from({ length: n }, (_, i) => start + (span * i) / n);
}

/**
 * Next run strictly after `after`.
 * per_day: evenly spaced slots inside the daily window.
 * interval: `lastRunAt + intervalHours`, pushed into the window when it falls outside.
 */
export function computeNextRun(
  cfg: ScheduleConfig,
  timeZone: string,
  after: Date,
  lastRunAt?: Date | null,
): Date {
  const { start, end } = windowBounds(cfg);

  if (cfg.scheduleMode === "interval") {
    const hours = Math.max(0.25, cfg.intervalHours || 1);
    let candidate = lastRunAt ? new Date(lastRunAt.getTime() + hours * 3600_000) : new Date(after.getTime() + 60_000);
    if (candidate <= after) candidate = new Date(after.getTime() + 60_000);
    return fitIntoWindow(candidate, start, end, timeZone);
  }

  const slots = dailySlots(cfg);
  for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
    const base = localDate(new Date(after.getTime() + dayOffset * 86400_000), timeZone);
    for (const h of slots) {
      const t = zonedInstant(base.y, base.m, base.d, h, timeZone);
      if (t > after) return t;
    }
  }
  return new Date(after.getTime() + 86400_000);
}

function fitIntoWindow(candidate: Date, start: number, end: number, timeZone: string): Date {
  const { y, m, d } = localDate(candidate, timeZone);
  const dayStart = zonedInstant(y, m, d, start, timeZone);
  const dayEnd = zonedInstant(y, m, d, end, timeZone);
  if (candidate < dayStart) return dayStart;
  if (candidate >= dayEnd) {
    const next = localDate(new Date(dayStart.getTime() + 36 * 3600_000), timeZone);
    return zonedInstant(next.y, next.m, next.d, start, timeZone);
  }
  return candidate;
}

export function describeSchedule(cfg: ScheduleConfig): string {
  const { start, end } = windowBounds(cfg);
  const win = `между ${start}:00 и ${end}:00`;
  if (cfg.scheduleMode === "interval") return `на всеки ${cfg.intervalHours} ч, ${win}`;
  return `${cfg.perDay} пъти на ден, ${win}`;
}
