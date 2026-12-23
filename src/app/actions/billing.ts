"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { ownedBusiness } from "@/lib/business";
import { checkoutUrl, portalUrl } from "@/lib/billing";
import { isPlan } from "@/lib/plans";
import { StripeError } from "@/lib/stripe";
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
