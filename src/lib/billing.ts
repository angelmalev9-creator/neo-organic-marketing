import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { and, asc, desc, eq, inArray, lt, ne, notInArray, or } from "drizzle-orm";
import { db, schema } from "./db";
import type { Business, Subscription, User } from "./db/schema";
import { appUrl } from "./business";
import { accessAt, euro, isPlan, PLAN_LIST, PLANS, subRuns, type Access, type PlanId } from "./plans";
import { billingMode, saveTestKey, stripe, StripeError, stripeKey, STRIPE_VERSION, TEST_KEY } from "./stripe";

// Trial and subscriptions. Stripe holds the truth: every change (webhook, coming back from the
// payment page, the cron) makes the app ask Stripe for the subscription and store what it says.

const APP = "neo-social-pro";
const BRAND = "NEO Social Pro";

/** The team's own accounts (BILLING_TEAM: emails, comma-separated): they see test mode and are never stopped. */
export function isTeam(email: string) {
  return (process.env.BILLING_TEAM ?? "")
    .toLowerCase()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .includes(email.trim().toLowerCase());
}

// ------------------------------------------------------------------ what an account may do
/** When real subscriptions began (the first live setup). */
async function billingSince(): Promise<Date | null> {
  const [first] = await db.select({ at: schema.billingSetup.createdAt }).from(schema.billingSetup).where(eq(schema.billingSetup.livemode, true)).orderBy(asc(schema.billingSetup.createdAt)).limit(1);
  return first?.at ?? null;
}

/** The subscription that counts: one that runs, else the latest. */
function pickSub(subs: Subscription[], now: Date) {
  const sorted = [...subs].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return sorted.find((s) => isPlan(s.plan) && subRuns({ ...s, plan: s.plan }, now)) ?? sorted[0] ?? null;
}

export async function accessMap(ids: string[], now = new Date()): Promise<Map<string, Access>> {
  const out = new Map<string, Access>();
  const unique = [...new Set(ids)];
  if (!unique.length) return out;
  const mode = await billingMode();
  const rows = await db.select({ id: schema.businesses.id, userId: schema.businesses.userId }).from(schema.businesses).where(inArray(schema.businesses.id, unique));
  if (!rows.length) return out;
  const [users, subs, since] = await Promise.all([
    db
      .select({ id: schema.users.id, email: schema.users.email, createdAt: schema.users.createdAt })
      .from(schema.users)
      .where(inArray(schema.users.id, [...new Set(rows.map((r) => r.userId))])),
    mode === "off"
      ? []
      : db
          .select()
          .from(schema.subscriptions)
          .where(and(inArray(schema.subscriptions.businessId, unique), eq(schema.subscriptions.livemode, mode === "live"))),
    mode === "live" ? billingSince() : null,
  ]);
  for (const r of rows) {
    const user = users.find((u) => u.id === r.userId);
    const sub = pickSub(subs.filter((s) => s.businessId === r.id), now);
    out.set(
      r.id,
      accessAt({
        mode,
        team: !!user && isTeam(user.email),
        registeredAt: user?.createdAt ?? now,
        billingSince: since,
        sub: sub && isPlan(sub.plan) ? { plan: sub.plan, status: sub.status, periodStart: sub.periodStart, periodEnd: sub.periodEnd, cancelAt: sub.cancelAt } : null,
        now,
      }),
    );
  }
  return out;
}

export async function accessFor(businessId: string, now = new Date()): Promise<Access> {
  const a = (await accessMap([businessId], now)).get(businessId);
  if (!a) throw new Error("Бизнесът не е намерен.");
  return a;
}

export const ENDED_TEXT = "Пробният период свърши. Изберете план от „Абонамент“ и AI продължава оттам, докъдето стигна.";

/** Throws with a text for the owner when the business has no trial and no subscription. */
export async function requireAccess(businessId: string) {
  const a = await accessFor(businessId);
  if (!a.allowed) throw new Error(ENDED_TEXT);
  return a;
}

/** How many businesses an account may try for free at the same time. */
export const TRIAL_BUSINESSES = 3;

/** Whether the account may add one more business (each one costs AI work before it is paid for). */
export async function mayAddBusiness(user: User) {
  if (isTeam(user.email) || (await billingMode()) !== "live") return true;
  const own = await db.select({ id: schema.businesses.id }).from(schema.businesses).where(eq(schema.businesses.userId, user.id));
  const access = await accessMap(own.map((b) => b.id));
  return [...access.values()].filter((a) => !a.plan).length < TRIAL_BUSINESSES;
}

// ------------------------------------------------------------------ the app's things in Stripe
type Price = { id: string; unit_amount: number; currency: string; product: string; recurring?: { interval: string } };
type List<T> = { data: T[]; has_more?: boolean };

const productId = (p: PlanId) => `neo_social_${p}`;
const planOfProduct = (id: string): PlanId | null => PLAN_LIST.find((p) => productId(p.id) === id)?.id ?? null;

/** The webhook address carries a code only Stripe is given, so nobody else can make the app work. */
export function webhookCode() {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "").update("stripe-webhook").digest("hex").slice(0, 32);
}
export function webhookCodeOk(code: string) {
  const a = Buffer.from(code);
  const b = Buffer.from(webhookCode());
  return !!process.env.AUTH_SECRET && a.length === b.length && timingSafeEqual(a, b);
}
const webhookUrl = () => `${appUrl()}/api/stripe/webhook/${webhookCode()}`;

const EVENTS = ["checkout.session.completed", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "customer.subscription.paused", "customer.subscription.resumed", "invoice.paid", "invoice.payment_failed"];

/** Changes with the key and with anything below that Stripe has to be told about. */
const setupKey = async () =>
  createHash("sha256")
    .update([await stripeKey(), "2", JSON.stringify(PLAN_LIST.map((p) => [p.id, p.name, p.cents, p.points[0]])), appUrl(), webhookCode()].join("|"))
    .digest("hex")
    .slice(0, 24);

async function ensureProduct(p: (typeof PLAN_LIST)[number]) {
  const about = { name: `${BRAND} ${p.name}`, description: p.points[0], images: [`${appUrl()}/icons/icon-512.png`], metadata: { app: APP, plan: p.id } };
  try {
    await stripe("POST", "products", { id: productId(p.id), ...about });
  } catch (e) {
    if (!(e instanceof StripeError) || e.code !== "resource_already_exists") throw e;
    await stripe("POST", `products/${productId(p.id)}`, { ...about, active: true });
  }
}

async function ensurePrice(p: (typeof PLAN_LIST)[number]) {
  const lookup = `${productId(p.id)}_month`;
  const { data } = await stripe<List<Price>>("GET", "prices", { lookup_keys: [lookup], active: true, limit: 1 });
  const has = data[0];
  if (has && has.unit_amount === p.cents && has.currency === "eur" && has.product === productId(p.id)) return has.id;
  const made = await stripe<Price>("POST", "prices", {
    product: productId(p.id),
    currency: "eur",
    unit_amount: p.cents,
    recurring: { interval: "month" },
    lookup_key: lookup,
    transfer_lookup_key: true,
    metadata: { app: APP, plan: p.id },
  });
  return made.id;
}

async function ensurePortal(prices: Record<string, string>) {
  const { data } = await stripe<List<{ id: string; metadata?: Record<string, string> }>>("GET", "billing_portal/configurations", { active: true, limit: 100 });
  const mine = data.find((c) => c.metadata?.app === APP);
  const params = {
    business_profile: { headline: `${BRAND}: вашият абонамент`, privacy_policy_url: `${appUrl()}/privacy`, terms_of_service_url: `${appUrl()}/terms` },
    default_return_url: `${appUrl()}/dashboard/billing`,
    features: {
      customer_update: { enabled: true, allowed_updates: ["name", "email", "address", "tax_id"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end", cancellation_reason: { enabled: true, options: ["too_expensive", "missing_features", "switched_service", "unused", "customer_service", "too_complex", "low_quality", "other"] } },
      // A bigger plan starts now and only the difference is charged; a smaller one starts with the next month.
      subscription_update: {
        enabled: true,
        default_allowed_updates: ["price"],
        proration_behavior: "always_invoice",
        products: PLAN_LIST.map((p) => ({ product: productId(p.id), prices: [prices[p.id]] })),
        schedule_at_period_end: { conditions: [{ type: "decreasing_item_amount" }] },
      },
    },
    metadata: { app: APP },
  };
  return (await stripe<{ id: string }>("POST", mine ? `billing_portal/configurations/${mine.id}` : "billing_portal/configurations", params)).id;
}

async function ensureWebhook() {
  const url = webhookUrl();
  const { data } = await stripe<List<{ id: string; url: string; status: string }>>("GET", "webhook_endpoints", { limit: 100 });
  const mine = data.find((w) => w.url === url);
  if (mine) return (await stripe<{ id: string }>("POST", `webhook_endpoints/${mine.id}`, { enabled_events: EVENTS, disabled: false })).id;
  return (await stripe<{ id: string }>("POST", "webhook_endpoints", { url, enabled_events: EVENTS, api_version: STRIPE_VERSION, description: BRAND, metadata: { app: APP } })).id;
}

/** Takes the test key the owner pasted: checks it with Stripe, saves it and prepares the account. */
export async function connectTestKey(raw: string) {
  const key = raw.trim();
  if (/^pk_/.test(key)) throw new Error("Това е Publishable ключът. Трябва Secret key, редът под него: започва със sk_test_.");
  if (/^(sk|rk)_live_/.test(key)) throw new Error("Това е ключът за истински плащания. Тук се поставя само тестовият: започва със sk_test_.");
  if (!TEST_KEY.test(key)) throw new Error("Ключът трябва да започва със sk_test_. Копирайте го целия от Stripe.");
  try {
    await stripe("GET", "prices", { limit: 1 }, undefined, key);
  } catch (e) {
    if (e instanceof StripeError && e.status === 401) throw new Error("Stripe не приема този ключ. Копирайте го отново, целия.");
    throw e;
  }
  await saveTestKey(key);
  try {
    await ensureSetup();
  } catch (e) {
    await saveTestKey("");
    throw e;
  }
}

/** Creates the prices, the customer portal and the webhook in the Stripe account, once per key. */
export async function ensureSetup() {
  const key = await setupKey();
  const [row] = await db.select().from(schema.billingSetup).where(eq(schema.billingSetup.key, key));
  // Stripe can only reach the real site; the preview works without a webhook.
  const wantsHook = process.env.VERCEL_ENV === "production" && !!process.env.APP_URL;
  if (row && (row.webhookId || !wantsHook)) return row;
  const livemode = (await billingMode()) === "live";
  let prices = row?.prices ?? {};
  let portalId = row?.portalId ?? "";
  if (!row) {
    prices = {};
    for (const p of PLAN_LIST) {
      await ensureProduct(p);
      prices[p.id] = await ensurePrice(p);
    }
    portalId = await ensurePortal(prices);
  }
  const webhookId = wantsHook ? await ensureWebhook() : "";
  const [saved] = await db.insert(schema.billingSetup).values({ key, livemode, prices, portalId, webhookId }).onConflictDoUpdate({ target: schema.billingSetup.key, set: { prices, portalId, webhookId } }).returning();
  return saved;
}

// ------------------------------------------------------------------ keeping in step with Stripe
type StripeSub = {
  id: string;
  livemode: boolean;
  status: string;
  customer: string | { id: string };
  created: number;
  cancel_at: number | null;
  cancel_at_period_end: boolean;
  ended_at: number | null;
  trial_end: number | null;
  metadata?: Record<string, string>;
  items: { data: { price: { product: string | { id: string } }; current_period_start: number; current_period_end: number }[] };
};
const date = (s: number | null | undefined) => (s ? new Date(s * 1000) : null);
const idOf = (v: string | { id: string }) => (typeof v === "string" ? v : v.id);
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Asks Stripe for one subscription and stores what it says. Null when it is not one of this app's. */
export async function syncSubscription(id: string): Promise<Subscription | null> {
  if (!/^sub_[A-Za-z0-9]{6,}$/.test(id)) return null;
  let s: StripeSub;
  try {
    s = await stripe<StripeSub>("GET", `subscriptions/${id}`);
  } catch (e) {
    if (!(e instanceof StripeError) || e.status !== 404) throw e;
    // Gone from Stripe (another account, wiped test data): it no longer carries anything.
    await db.update(schema.subscriptions).set({ status: "canceled", updatedAt: new Date() }).where(eq(schema.subscriptions.id, id));
    return null;
  }
  const item = s.items.data[0];
  const plan = item ? planOfProduct(idOf(item.price.product)) : null;
  const businessId = s.metadata?.business_id ?? "";
  if (s.metadata?.app !== APP || !plan || !UUID.test(businessId)) return null;
  const [biz] = await db.select().from(schema.businesses).where(eq(schema.businesses.id, businessId));
  if (!biz) return null;
  const periodEnd = date(item.current_period_end);
  const values = {
    businessId: biz.id,
    userId: biz.userId,
    livemode: s.livemode,
    customerId: idOf(s.customer),
    plan,
    status: s.status,
    periodStart: date(item.current_period_start),
    periodEnd,
    cancelAt: date(s.cancel_at) ?? (s.cancel_at_period_end ? periodEnd : null),
    updatedAt: new Date(),
  };
  const [before] = await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.id, s.id));
  const [row] = await db
    .insert(schema.subscriptions)
    .values({ id: s.id, createdAt: date(s.created) ?? new Date(), ...values })
    .onConflictDoUpdate({ target: schema.subscriptions.id, set: values })
    .returning();
  // The plan's settings follow the subscription when it is a new one or another plan.
  if (s.livemode && ["active", "trialing"].includes(s.status) && before?.plan !== plan) await fitSettings(biz, plan);
  return row;
}

/** "Всеки ден" turns daily posting on; "Основен" brings a busier plan down to what it includes. */
async function fitSettings(b: Business, plan: PlanId) {
  const max = PLANS[plan].limits;
  const next =
    plan === "daily"
      ? { planPostsPerWeek: max.postsPerWeek, planVideosPerWeek: max.videosPerWeek }
      : { planPostsPerWeek: Math.min(b.planPostsPerWeek, max.postsPerWeek), planVideosPerWeek: Math.min(b.planVideosPerWeek, max.videosPerWeek) };
  await db.update(schema.businesses).set(next).where(eq(schema.businesses.id, b.id));
}

/** The subscription an event is about, whatever the event. */
export function subscriptionOfEvent(event: unknown): string {
  const o = (event as { data?: { object?: Record<string, unknown> } } | null)?.data?.object;
  if (!o) return "";
  const parent = (o.parent as { subscription_details?: { subscription?: unknown } } | null | undefined)?.subscription_details?.subscription;
  const v = o.object === "subscription" ? o.id : (o.subscription ?? parent);
  return typeof v === "string" ? v : v && typeof v === "object" && typeof (v as { id?: unknown }).id === "string" ? (v as { id: string }).id : "";
}

/** Back from the payment page: stores the new subscription at once, without waiting for the webhook. */
export async function syncCheckout(sessionId: string, userId: string) {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) return null;
  const s = await stripe<{ client_reference_id: string | null; subscription: string | { id: string } | null }>("GET", `checkout/sessions/${sessionId}`);
  if (!s.subscription) return null;
  const row = await syncSubscription(idOf(s.subscription));
  return row && row.userId === userId ? row : null;
}

/** The Stripe ids of a business's subscriptions that may still change. */
export async function subscriptionsOf(businessId: string) {
  const rows = await db
    .select({ id: schema.subscriptions.id, status: schema.subscriptions.status })
    .from(schema.subscriptions)
    .where(and(eq(schema.subscriptions.businessId, businessId), eq(schema.subscriptions.livemode, (await billingMode()) === "live")));
  return rows.filter((r) => !["canceled", "incomplete_expired"].includes(r.status)).map((r) => r.id);
}

/** The cron's safety net: subscriptions whose month is over or that were not looked at for a day. */
export async function refreshSubscriptions(now = new Date(), limit = 10) {
  const mode = await billingMode();
  if (mode === "off") return 0;
  await ensureSetup();
  const due = await db
    .select({ id: schema.subscriptions.id })
    .from(schema.subscriptions)
    .where(
      and(
        eq(schema.subscriptions.livemode, mode === "live"),
        notInArray(schema.subscriptions.status, ["canceled", "incomplete_expired"]),
        or(
          and(lt(schema.subscriptions.periodEnd, now), lt(schema.subscriptions.updatedAt, new Date(now.getTime() - 3600_000))),
          lt(schema.subscriptions.updatedAt, new Date(now.getTime() - 86400_000)),
        ),
      ),
    )
    .orderBy(asc(schema.subscriptions.updatedAt))
    .limit(limit);
  let n = 0;
  for (const s of due) if (await syncSubscription(s.id).catch(() => null)) n++;
  return n;
}

// ------------------------------------------------------------------ paying
/** Where Stripe sends the owner back to: the site the owner is on. */
const returnBase = () => (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : appUrl());

async function customerOf(userId: string) {
  const [s] = await db
    .select({ customerId: schema.subscriptions.customerId })
    .from(schema.subscriptions)
    .where(and(eq(schema.subscriptions.userId, userId), eq(schema.subscriptions.livemode, (await billingMode()) === "live"), ne(schema.subscriptions.customerId, "")))
    .orderBy(desc(schema.subscriptions.createdAt))
    .limit(1);
  return s?.customerId ?? "";
}

/** The address of Stripe's payment page for a plan. A business that already has one is sent to change it instead. */
export async function checkoutUrl(user: User, b: Business, plan: PlanId, now = new Date(), freeUntil?: Date): Promise<string> {
  const access = await accessFor(b.id, now);
  if (!access.visible) throw new Error("Плащанията още не са включени.");
  // One that runs, or whose card failed, is changed there; a second one would be charged twice.
  if (access.sub && ["active", "trialing", "past_due", "unpaid", "paused"].includes(access.sub.status)) return portalUrl(user, b);
  const setup = await ensureSetup();
  const p = PLANS[plan];
  const meta = { app: APP, business_id: b.id, user_id: user.id, plan };
  // The free days stay free: the first payment is taken when they end (Stripe needs two days' notice).
  const free = freeUntil ?? (access.state === "trial" ? access.trialEndsAt : null);
  const trialEnd = free && free.getTime() - now.getTime() > 49 * 3600_000 ? Math.floor(free.getTime() / 1000) : undefined;
  const create = (customer: string, own = true) =>
    stripe<{ url: string }>(
      "POST",
      "checkout/sessions",
      {
        mode: "subscription",
        // The owner of the Stripe account is the seller, also where Stripe offers to be it ("Managed Payments").
        ...(own ? { managed_payments: { enabled: false } } : {}),
        // Euro everywhere: no prices converted to the visitor's currency.
        adaptive_pricing: { enabled: false },
        line_items: [{ price: setup.prices[plan], quantity: 1 }],
        client_reference_id: b.id,
        ...(customer ? { customer, customer_update: { name: "auto", address: "auto" } } : { customer_email: user.email }),
        success_url: `${returnBase()}/dashboard/billing?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${returnBase()}/dashboard/billing`,
        locale: "bg",
        // Companies can add their name and VAT number for the invoice.
        tax_id_collection: { enabled: true },
        branding_settings: { display_name: BRAND, button_color: "#fe5f04", background_color: "#ffffff", border_style: "rounded", icon: { type: "url", url: `${appUrl()}/icons/icon-512.png` } },
        custom_text: { submit: { message: `План „${p.name}“ за ${b.name}: ${euro(p.cents)} на месец. Подновява се всеки месец, докато не го откажете от страница „Абонамент“.` } },
        metadata: meta,
        subscription_data: { metadata: meta, description: `${b.name}`.slice(0, 200), trial_end: trialEnd },
      },
      // Two quick clicks open the same payment page.
      createHash("sha256").update(["eur", setup.key, b.id, plan, customer, own, trialEnd ?? 0, b.name, Math.floor(now.getTime() / 600_000)].join("|")).digest("hex"),
    );
  // Accounts without "Managed Payments" may not know the setting that turns it off.
  const open = (customer: string) =>
    create(customer).catch((e) => {
      if (e instanceof StripeError && e.code === "parameter_unknown" && e.message.includes("managed_payments")) return create(customer, false);
      throw e;
    });
  const customer = await customerOf(user.id);
  try {
    return (await open(customer)).url;
  } catch (e) {
    // The customer was deleted in Stripe: start with a new one.
    if (customer && e instanceof StripeError && e.code === "resource_missing") return (await open("")).url;
    throw e;
  }
}

/** The address of Stripe's page for the card, the invoices, another plan and cancelling. */
export async function portalUrl(user: User, b: Business) {
  const setup = await ensureSetup();
  const [own] = await db
    .select({ customerId: schema.subscriptions.customerId })
    .from(schema.subscriptions)
    .where(and(eq(schema.subscriptions.businessId, b.id), eq(schema.subscriptions.livemode, (await billingMode()) === "live")))
    .orderBy(desc(schema.subscriptions.createdAt))
    .limit(1);
  const customer = own?.customerId || (await customerOf(user.id));
  if (!customer) throw new Error("Още няма абонамент.");
  return (await stripe<{ url: string }>("POST", "billing_portal/sessions", { customer, configuration: setup.portalId, return_url: `${returnBase()}/dashboard/billing?back=1`, locale: "bg" })).url;
}
