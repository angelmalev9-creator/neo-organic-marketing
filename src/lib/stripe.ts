import "server-only";
import type { BillingMode } from "./plans";

// Stripe's REST API with fetch. The secret key comes from STRIPE_SECRET_KEY and is never logged,
// stored or shown; its prefix says whether this is test mode or real money.

/** Pinned, so an upgrade of the account's default version never changes what the app reads. */
export const STRIPE_VERSION = "2025-09-30.clover";

export const stripeKey = () => (process.env.STRIPE_SECRET_KEY ?? "").trim();

export function billingMode(): BillingMode {
  const k = stripeKey();
  return /^(sk|rk)_live_/.test(k) ? "live" : /^(sk|rk)_test_/.test(k) ? "test" : "off";
}

export class StripeError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

type Param = string | number | boolean | null | undefined | Param[] | { [k: string]: Param };

/** Stripe's form encoding: {a: {b: 1}, c: [x]} → a[b]=1&c[0]=x */
export function encodeParams(params: Record<string, Param>) {
  const out = new URLSearchParams();
  const add = (key: string, v: Param) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => add(`${key}[${i}]`, x));
    else if (typeof v === "object") for (const [k, x] of Object.entries(v)) add(`${key}[${k}]`, x);
    else out.append(key, String(v));
  };
  for (const [k, v] of Object.entries(params)) add(k, v);
  return out;
}

export async function stripe<T = Record<string, unknown>>(method: "GET" | "POST" | "DELETE", path: string, params: Record<string, Param> = {}, idempotencyKey?: string): Promise<T> {
  const key = stripeKey();
  if (!key) throw new StripeError("Плащанията още не са включени.", 0, "no_key");
  const body = encodeParams(params);
  const query = method === "GET" && body.size ? `?${body}` : "";
  const res = await fetch(`https://api.stripe.com/v1/${path}${query}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Stripe-Version": STRIPE_VERSION,
      ...(method === "GET" ? {} : { "Content-Type": "application/x-www-form-urlencoded" }),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "GET" ? undefined : body.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string; type?: string } };
  if (!res.ok || json.error) throw new StripeError(json.error?.message ?? `Stripe ${res.status}`, res.status, json.error?.code ?? json.error?.type ?? "");
  return json as T;
}
