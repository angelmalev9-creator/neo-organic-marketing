"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ownedBusiness } from "@/lib/business";
import { checkoutUrl, connectTestKey, isTeam, portalUrl } from "@/lib/billing";
import { isPlan } from "@/lib/plans";
import { keyFromEnv, saveTestKey, StripeError } from "@/lib/stripe";
import type { FormState } from "./auth";

/** What went wrong, in words for the owner; Stripe's own message goes to the log. */
function reason(e: unknown) {
  if (e instanceof StripeError || (e instanceof Error && e.name === "TimeoutError")) {
    console.error("[billing]", e.message);
    return "Страницата за плащане не се отвори. Опитайте пак след минута.";
  }
  return e instanceof Error ? e.message : String(e);
}

export async function startCheckout(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const plan = form.get("plan");
  if (!isPlan(plan)) return { error: "Изберете план." };
  let url: string;
  try {
    url = await checkoutUrl(user, await ownedBusiness(user.id, String(form.get("businessId"))), plan);
  } catch (e) {
    return { error: reason(e) };
  }
  redirect(url);
}

export async function openPortal(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  let url: string;
  try {
    url = await portalUrl(user, await ownedBusiness(user.id, String(form.get("businessId"))));
  } catch (e) {
    return { error: reason(e) };
  }
  redirect(url);
}

/** The team pastes Stripe's test key here, so test mode needs no change on the server. */
export async function saveStripeTestKey(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!isTeam(user.email)) return { error: "Няма достъп." };
  if (keyFromEnv()) return { error: "Ключът вече е зададен в настройките на сървъра." };
  try {
    await connectTestKey(String(form.get("key") ?? ""));
  } catch (e) {
    if (e instanceof StripeError) {
      console.error("[billing]", e.message);
      return { error: "Stripe не позволи настройката с този ключ. Използвайте Secret key, не Restricted." };
    }
    return { error: reason(e) };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: "Stripe е свързан." };
}

export async function forgetStripeTestKey() {
  const user = await requireUser();
  if (!isTeam(user.email)) return;
  await saveTestKey("");
  revalidatePath("/dashboard", "layout");
}
