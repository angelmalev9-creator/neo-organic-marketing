import { redirect } from "next/navigation";
import { forgetStripeTestKey, openPortal, saveStripeTestKey } from "@/app/actions/billing";
import { ActionForm } from "@/components/action-form";
import { FreshOnBack } from "@/components/billing/access-chip";
import { ChoosePlan, day } from "@/components/billing/choose-plan";
import { Notice, PageHeader, btnGhostCls, inputCls } from "@/components/ui";
import { accessFor, syncCheckout, syncSubscription, subscriptionsOf } from "@/lib/billing";
import { requireBusiness } from "@/lib/business";
import { daysText, euro, GRACE_DAYS, PLANS, type Access } from "@/lib/plans";
import { keyFromEnv } from "@/lib/stripe";
import { TRIAL_DAYS } from "@/lib/trial";

export const maxDuration = 60;

/** What the account has now, in one sentence and a line under it. */
function status(a: Access, tz: string): { title: string; text: string; warn?: boolean } {
  const s = a.sub;
  const p = a.plan ? PLANS[a.plan] : null;
  if (p && s) {
    if (a.state === "past_due") {
      const stop = s.periodStart ? new Date(s.periodStart.getTime() + GRACE_DAYS * 86400_000) : null;
      return { title: "Плащането не мина", text: `Обновете картата${stop ? ` до ${day(stop, tz)}` : ""}, за да не спре планът „${p.name}“. Дотогава всичко работи.`, warn: true };
    }
    if (s.cancelAt) return { title: `План „${p.name}“ до ${day(s.cancelAt, tz)}`, text: "Отказахте абонамента. Дотогава всичко работи, а след това нищо не се плаща. Можете да го върнете с един клик." };
    if (a.state === "trialing") return { title: `Избрахте „${p.name}“`, text: `Първото плащане от ${euro(p.cents)} е на ${day(s.periodEnd ?? new Date(), tz)}. Дотогава ползвате пробния период безплатно.` };
    return { title: `План „${p.name}“ е активен`, text: s.periodEnd ? `Следващо плащане: ${euro(p.cents)} на ${day(s.periodEnd, tz)}.` : `${euro(p.cents)} на месец.` };
  }
  if (a.state === "trial") return { title: `Остават ${daysText(a.daysLeft)} безплатно`, text: `Пробният период е до ${day(a.trialEndsAt!, tz)}. Ако изберете план сега, ${a.daysLeft > 2 ? "пак плащате чак след него" : "публикациите няма да спрат"}.` };
  if (a.state === "ended") return { title: s && !s.status.startsWith("incomplete") ? "Абонаментът свърши" : "Пробният период свърши", text: "Нищо не е изтрито. Изберете план и AI продължава оттам, докъдето стигна.", warn: true };
  return { title: "Вашият акаунт е безплатен", text: "Планът ви работи без абонамент и без краен срок." };
}

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ session_id?: string; ok?: string; back?: string }> }) {
  const [{ user, business: b }, sp] = await Promise.all([requireBusiness(), searchParams]);
  const first = await accessFor(b.id);
  if (!first.visible) redirect("/dashboard");
  if (first.mode === "off") return <ConnectStripe />;

  // Back from Stripe: read the change at once, the webhook may come a moment later.
  if (sp.session_id) {
    const row = await syncCheckout(sp.session_id, user.id).catch(() => null);
    redirect(`/dashboard/billing?ok=${row ? "1" : "wait"}`);
  }
  if (sp.back) {
    await Promise.all((await subscriptionsOf(b.id)).map((id) => syncSubscription(id).catch(() => null)));
    redirect("/dashboard/billing");
  }

  const access = await accessFor(b.id);
  const s = status(access, b.timezone);
  const manage = !!access.sub && ["active", "trialing", "past_due", "unpaid", "paused"].includes(access.sub.status);
  return (
    <>
      <FreshOnBack />
      <PageHeader title="Абонамент" subtitle={`За ${b.name}. Всеки бизнес има свой план.`} />
      {access.mode === "test" && (
        <div className="mb-6 rounded-2xl bg-ink px-5 py-4 text-[14.5px] leading-relaxed text-white">
          <span className="font-semibold">Тестов режим.</span> Тази страница се вижда само от вашия акаунт и не се теглят истински пари. Платете с карта <span className="whitespace-nowrap font-mono text-[13.5px]">4242 4242 4242 4242</span>, произволна бъдеща дата и произволен код.
          {!keyFromEnv() && (
            <form action={forgetStripeTestKey} className="mt-2">
              <button className="text-[13px] font-medium text-white/70 underline underline-offset-2 hover:text-white">Махни тестовия ключ</button>
            </form>
          )}
        </div>
      )}
      {sp.ok === "1" && access.plan && <Notice>Готово! План „{PLANS[access.plan].name}“ работи.</Notice>}
      {sp.ok === "wait" && !access.plan && <Notice tone="amber">Плащането се обработва. Презаредете страницата след минута.</Notice>}

      <section className={`mb-8 rounded-[24px] p-6 sm:p-7 ${s.warn ? "bg-primary-soft ring-1 ring-primary/25" : "bg-surface shadow-card ring-1 ring-black/[0.04]"}`}>
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 max-w-2xl">
            <h2 className="text-[22px] font-semibold tracking-tight text-ink">{s.title}</h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-ink-2">{s.text}</p>
          </div>
          {manage && (
            <ActionForm action={openPortal} submit={access.state === "past_due" ? "Обнови картата" : access.sub?.cancelAt ? "Върни абонамента" : "Управление"} pendingText="Отваря се…" buttonClass={btnGhostCls}>
              <input type="hidden" name="businessId" value={b.id} />
            </ActionForm>
          )}
        </div>
        {access.state === "trial" && (
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-canvas">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (access.daysLeft / TRIAL_DAYS) * 100)}%` }} />
          </div>
        )}
      </section>

      <ChoosePlan businessId={b.id} access={access} timezone={b.timezone} />

      <p className="mx-auto mt-8 max-w-2xl text-center text-[13.5px] leading-relaxed text-muted">
        Плаща се с карта през Stripe, веднъж месечно. Отказвате по всяко време от тази страница и планът работи до края на платения месец. При плащането можете да добавите име на фирма и ДДС номер.
      </p>
    </>
  );
}

/** Only the team sees this, and only until Stripe is connected. */
function ConnectStripe() {
  return (
    <>
      <PageHeader title="Абонамент" subtitle="Вижда се само от вашия акаунт. Клиентите още не виждат нищо." />
      <section className="max-w-xl rounded-[24px] bg-surface p-6 shadow-card ring-1 ring-black/[0.04] sm:p-8">
        <h2 className="text-[22px] font-semibold tracking-tight text-ink">Свържете Stripe за тест</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-ink-2">
          <li>
            Отворете{" "}
            <a href="https://dashboard.stripe.com/test/apikeys" target="_blank" rel="noreferrer" className="font-medium text-primary-ink underline underline-offset-2">
              ключовете в Stripe
            </a>
            .
          </li>
          <li>Копирайте „Secret key“. Започва със sk_test_ и е под „Publishable key“.</li>
          <li>Поставете го тук.</li>
        </ol>
        <ActionForm action={saveStripeTestKey} submit="Свържи" pendingText="Свързвам…" className="mt-6 space-y-4">
          <input name="key" type="password" required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="sk_test_…" aria-label="Тестов ключ от Stripe" className={inputCls} />
        </ActionForm>
        <p className="mt-5 text-[13px] leading-relaxed text-muted">Приема се само тестов ключ, пази се криптиран и пари не се теглят.</p>
      </section>
    </>
  );
}
