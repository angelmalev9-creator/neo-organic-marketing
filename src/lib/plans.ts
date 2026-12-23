import { TRIAL_DAYS } from "./trial";

// The two plans and what an account may do right now: pure functions, no database and no network.
// Prices are per business and month, in euro cents.

export type PlanId = "basic" | "daily";
export type PlanLimits = {
  postsPerWeek: number;
  videosPerWeek: number;
  /** Posts still to come in the next 30 days, the extra "like this one" posts included. */
  ahead: number;
};
export type PlanInfo = { id: PlanId; name: string; cents: number; tagline: string; points: string[]; limits: PlanLimits };

export const PLANS: Record<PlanId, PlanInfo> = {
  basic: {
    id: "basic",
    name: "Основен",
    cents: 990,
    tagline: "За редовно присъствие",
    points: ["До 4 публикации на седмица, около 17 на месец", "1 Reel с глас на седмица", "Facebook, Instagram и YouTube Shorts", "Визии с вашето лого", "Автопилот, харесвания и коментари"],
    limits: { postsPerWeek: 4, videosPerWeek: 1, ahead: 20 },
  },
  daily: {
    id: "daily",
    name: "Всеки ден",
    cents: 1990,
    tagline: "За бизнес, който иска да расте",
    points: ["Публикация всеки ден, около 30 на месец", "До 3 Reels с глас на седмица", "Facebook, Instagram и YouTube Shorts", "Визии с вашето лого", "Автопилот, харесвания и коментари"],
    limits: { postsPerWeek: 7, videosPerWeek: 3, ahead: 34 },
  },
};
export const PLAN_LIST: PlanInfo[] = [PLANS.basic, PLANS.daily];
export const isPlan = (v: unknown): v is PlanId => v === "basic" || v === "daily";

/** 990 → „9,90 €“ */
export const euro = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;

/** off: no Stripe key; test: only the team sees it and nobody is stopped; live: real subscriptions. */
export type BillingMode = "off" | "test" | "live";

export type SubState = { plan: PlanId; status: string; periodStart: Date | null; periodEnd: Date | null; cancelAt: Date | null };

export type Access = {
  mode: BillingMode;
  /** Whether this account sees the subscription pages at all. */
  visible: boolean;
  /** free: the team's own account, or billing is off. ended: no trial and no subscription. */
  state: "free" | "trial" | "trialing" | "active" | "past_due" | "ended";
  /** Whether AI makes and publishes posts. */
  allowed: boolean;
  plan: PlanId | null;
  limits: PlanLimits;
  /** The end of the free days, and how many are left. Only for state "trial" and "ended". */
  trialEndsAt: Date | null;
  daysLeft: number;
  /** Visuals are made only for posts before this moment (null: no such limit). */
  visualsUntil: Date | null;
  sub: SubState | null;
};

const DAY = 86400_000;
/** While Stripe retries a card that failed, the plan runs this many days more. */
export const GRACE_DAYS = 14;

/** Whether a subscription in this state carries the plan. */
export function subRuns(s: SubState, now = new Date()) {
  if (s.cancelAt && s.cancelAt <= now) return false;
  if (s.status === "active" || s.status === "trialing") return true;
  if (s.status === "past_due") return !s.periodStart || now.getTime() < s.periodStart.getTime() + GRACE_DAYS * DAY;
  return false;
}

export function accessAt({
  mode,
  team,
  registeredAt,
  billingSince,
  sub,
  now = new Date(),
}: {
  mode: BillingMode;
  /** The team's own account: sees test mode, is never stopped. */
  team: boolean;
  registeredAt: Date;
  /** When real subscriptions began. Accounts from before then get their free days from that moment. */
  billingSince: Date | null;
  sub: SubState | null;
  now?: Date;
}): Access {
  const visible = mode === "live" || (mode === "test" && team);
  const runs = !!sub && subRuns(sub, now);
  const subState = runs ? (sub.status as "active" | "trialing" | "past_due") : null;
  const all = PLANS.daily.limits;
  if (mode !== "live" || team)
    return { mode, visible, state: subState ?? "free", allowed: true, plan: runs ? sub.plan : null, limits: all, trialEndsAt: null, daysLeft: 0, visualsUntil: null, sub: visible ? sub : null };

  if (runs) {
    // Cancelled, or still in its free days: no visuals for posts after the end.
    const until = sub.cancelAt ?? (sub.status === "trialing" ? sub.periodEnd : null);
    return { mode, visible, state: subState!, allowed: true, plan: sub.plan, limits: PLANS[sub.plan].limits, trialEndsAt: null, daysLeft: 0, visualsUntil: until, sub };
  }
  const from = Math.max(registeredAt.getTime(), (billingSince ?? now).getTime());
  const trialEndsAt = new Date(from + TRIAL_DAYS * DAY);
  const left = trialEndsAt.getTime() - now.getTime();
  // Someone who has paid before does not get free days again; a first payment that never went through does not count.
  const trial = left > 0 && (!sub || sub.status.startsWith("incomplete"));
  return {
    mode,
    visible,
    state: trial ? "trial" : "ended",
    allowed: trial,
    plan: null,
    limits: all,
    trialEndsAt,
    daysLeft: trial ? Math.ceil(left / DAY) : 0,
    visualsUntil: trial ? trialEndsAt : null,
    sub,
  };
}

export const daysText = (n: number) => (n === 1 ? "1 ден" : `${n} дни`);
