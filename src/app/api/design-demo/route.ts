import { renderPoster, type HeroImage } from "@/lib/design/render";
import { normalizePost, POST_LOOKS, isLayout, type Layout } from "@/lib/design/style";

export const maxDuration = 60;

// Sample posters for checking the design engine on preview deployments. Off in production.
const SAMPLES: Record<Layout, Record<string, unknown>> = {
  promo: { kicker: "Само този месец", headline: "Свежа *закуска* всяка сутрин", sub: "Печем от 6:00 с масло и истинско брашно.", points: ["Без консерванти", "Доставка до офиса", "Поръчка до 9:00"], badge: { top: "до", value: "−20%", bottom: "отстъпка" }, cta: "Поръчай сега" },
  editorial: { kicker: "Ново меню", headline: "Вечеря с *изглед* към морето", sub: "Сезонни ястия от местни продукти, всяка вечер от 18:00.", cta: "Запази маса" },
  panel: { headline: "Зъбите ви в *сигурни* ръце", sub: "Преглед, почистване и план за лечение в едно посещение.", chips: [{ value: "15 мин", label: "на прегледа" }, { value: "4,9★", label: "в Google" }], tagline: "Усмивка без *страх*", cta: "Запази час" },
  spotlight: { script: "Петък", headline: "Бургер *Smash* с двойно чедър", sub: "Само до неделя", badge: { top: "само", value: "12,90", bottom: "лв." }, cta: "Поръчай" },
  type: { kicker: "Съвет", headline: "3 грешки, които *оскъпяват* ремонта", sub: "Какво да проверите, преди да изберете майстор.", chips: [{ value: "3", label: "проверки" }, { value: "10 г.", label: "опит" }], cta: "Прочети" },
};

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV === "production") return new Response("Not found", { status: 404 });
  const q = new URL(request.url).searchParams;
  const layout: Layout = isLayout(q.get("layout")) ? (q.get("layout") as Layout) : "type";
  const L = POST_LOOKS[layout];
  const look = { scene: q.get("scene") ?? L.scene[0], tone: q.get("tone") ?? L.tone[0], flip: q.get("flip") === "1" };
  let hero: HeroImage | null = null;
  const heroUrl = q.get("hero");
  if (heroUrl && layout !== "type") {
    const r = await fetch(heroUrl);
    if (r.ok) hero = { data: Buffer.from(await r.arrayBuffer()), mime: r.headers.get("content-type") ?? "image/jpeg" };
  }
  const spec = normalizePost(
    { ...SAMPLES[layout], layout, accent: q.get("accent") ?? "#2F6FED" },
    { hasHero: !!hero, brand: { name: q.get("brand") ?? "Златно зърно", website: "https://zlatnozarno.bg", phone: q.get("phone") ?? "0888 123 456" }, look },
  );
  const jpg = await renderPoster(spec, hero);
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" } });
}
