import "server-only";
import { eq } from "drizzle-orm";
import { decrypt, encrypt } from "./crypto";
import { db, schema } from "./db";
import type { BillingMode } from "./plans";

// Stripe's REST API with fetch. The secret key comes from STRIPE_SECRET_KEY; without it, from the
// test key the team has saved on the subscription page (kept encrypted, test keys only, so real
// money can never be pointed at another account from inside the app). It is never logged or shown.

/** Pinned, so an upgrade of the account's default version never changes what the app reads. */
export const STRIPE_VERSION = "2025-09-30.clover";

const SAVED = "stripe_test_key";
export const TEST_KEY = /^(sk|rk)_test_[A-Za-z0-9_]{16,}$/;
export function keyFromEnv() {
  const k = (process.env.STRIPE_SECRET_KEY ?? "").trim();
  return /^(sk|rk)_(test|live)_/.test(k) ? k : "";
}

export async function stripeKey(): Promise<string> {
  const env = keyFromEnv();
  if (env) return env;
  const [row] = await db.select().from(schema.appSettings).where(eq(schema.appSettings.key, SAVED));
  if (!row?.valueEnc) return "";
  try {
    const k = decrypt(row.valueEnc);
    return TEST_KEY.test(k) ? k : "";
  } catch {
    return "";
  }
}

/** Saves the test key, or forgets it when empty. */
export async function saveTestKey(key: string) {
  if (key && !TEST_KEY.test(key)) throw new Error("Приема се само тестов ключ.");
  const valueEnc = key ? encrypt(key) : "";
  await db.insert(schema.appSettings).values({ key: SAVED, valueEnc }).onConflictDoUpdate({ target: schema.appSettings.key, set: { valueEnc, updatedAt: new Date() } }).returning();
}

export async function billingMode(): Promise<BillingMode> {
  const k = await stripeKey();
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

export async function stripe<T = Record<string, unknown>>(method: "GET" | "POST" | "DELETE", path: string, params: Record<string, Param> = {}, idempotencyKey?: string, withKey?: string): Promise<T> {
  const key = withKey ?? (await stripeKey());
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
