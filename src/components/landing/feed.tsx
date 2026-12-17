"use client";
import { useEffect, useRef, useState } from "react";
import { NetworkLogo } from "@/components/network-logo";
import { WordRotator } from "@/components/landing/word-rotator";
import { sized } from "@/lib/sample-img";

// Example businesses (made up) with visuals and Reels the platform really made for them.
const B = "https://tkrbqlpy6dasvct2.public.blob.vercel-storage.com";
export type FeedPost = {
  biz: string;
  initials: string;
  colour: string;
  net: "facebook_page" | "instagram";
  when: string;
  caption: string;
  img: string;
  video?: string;
  seconds?: number;
};
export const FEED: FeedPost[] = [
  { biz: "Златна питка", initials: "ЗП", colour: "#c98a2b", net: "instagram", when: "Пон 07:30", caption: "Топла закуска за целия екип, доставена до офиса преди 9:00. Поръчайте до 17:00 за утре сутрин ☕", img: `${B}/samples/bakery-FiHpVCvsSOX3rB9rwYM49CjJOGJE4m.jpg` },
  { biz: "Пулс Фитнес", initials: "ПФ", colour: "#e5322d", net: "instagram", when: "Reel · Пон 18:00", caption: "Първата тренировка с личен треньор е безплатна. Ела тази седмица.", img: `${B}/samples/reel-fitness2-thumb3-GJAvUsMZnhpQMG5j616CiV7Ef19WT4.jpg`, video: `${B}/reel/samples/reel-fitness2-rM0BaHWxRm9FzuX137rXkqSltxmYgr.mp4`, seconds: 31 },
  { biz: "Дентал Арт", initials: "ДА", colour: "#14b8a6", net: "facebook_page", when: "Вто 10:00", caption: "Професионално избелване за един час, без болка и с видим резултат. Свободни часове тази седмица.", img: `${B}/samples/cal-dental2-lOGdIXmXqpvkzbVkkL801Krys11R7S.jpg` },
  { biz: "Терасата", initials: "Т", colour: "#e0782d", net: "instagram", when: "Вто 19:00", caption: "Вечеря с изглед към морето: сезонно меню всяка вечер от 18:00. Резервирайте маса за двама 🌅", img: `${B}/samples/restaurant-nGSmkXKtvoCMO68IIonzLri4yqwscE.jpg` },
  { biz: "Зърно", initials: "З", colour: "#7a4b2a", net: "facebook_page", when: "Сря 08:00", caption: "Новото ни зърно от Етиопия е тук: плодово и меко. Флат уайт за 3,20 € цялата седмица.", img: `${B}/samples/coffee-ApOfQ5wbTy11fS2KpZvMkgzhmFhb19.jpg` },
  { biz: "Терасата", initials: "Т", colour: "#e0782d", net: "facebook_page", when: "Reel · Сря 20:00", caption: "Залез, риба на скара и маса за двама. Ето една вечер при нас.", img: `${B}/samples/reel-restaurant-thumb3-C2SNwNAEQ2eG8cduac8SW2mBX9vEsY.jpg`, video: `${B}/reel/samples/reel-restaurant-rsYkRFYo1HuoeeAcTJdrB0bRu2t1Ea.mp4`, seconds: 27 },
  { biz: "Мотор Про", initials: "МП", colour: "#e11d48", net: "facebook_page", when: "Чет 09:00", caption: "Смяна на масло и филтри за 30 минути, докато пиете кафе. Час за същия ден.", img: `${B}/samples/cal-oil2-Hwyst3n3HbwOnOktKAkGb9REfSbAcw.jpg` },
  { biz: "Боровец Шале", initials: "БШ", colour: "#0f766e", net: "instagram", when: "Чет 18:30", caption: "Стаи с камина на 5 минути от лифта. Зимните пакети със закуска вече са отворени ❄️", img: `${B}/samples/hotel-7o0Uf655s5hR4TBcc3hWnh63NyJbkS.jpg` },
  { biz: "Зелено", initials: "З", colour: "#16a34a", net: "instagram", when: "Пет 12:00", caption: "Любимите ти стайни растения с доставка до 24 часа, безплатна над 40 €. 🌿", img: `${B}/samples/plants-QI9akdUlobfkrdYF2zq1hAWmSGoOMi.jpg` },
  { biz: "Златна питка", initials: "ЗП", colour: "#c98a2b", net: "instagram", when: "Reel · Пет 07:00", caption: "Как се прави хлябът ни всяка сутрин, от тестото до витрината.", img: `${B}/samples/reel-bakery2-thumb3-FQrCFttRNgxJG8hu6VQN4DrGznGFwx.jpg`, video: `${B}/reel/samples/reel-bakery2-sKOIZTc7ZRDrSvrUnE34piFhbhMJ01.mp4`, seconds: 29 },
  { biz: "Баланс", initials: "Б", colour: "#1e3a8a", net: "facebook_page", when: "Съб 10:00", caption: "Годишна проверка на счетоводството преди края на годината. Запазете консултация.", img: `${B}/samples/accounting-Y7Yk9vALpynPZBLRYUPHzkt9LcUMia.jpg` },
  { biz: "Салон Лале", initials: "СЛ", colour: "#db2777", net: "instagram", when: "Нед 11:00", caption: "Нов цвят за празниците? Свободни часове в петък и събота ✨", img: `${B}/samples/beauty-OE1KpdtAguJJ8CKAtPBpz3SC7Am8kB.jpg` },
];

function Avatar({ p }: { p: FeedPost }) {
  return (
    <span className="relative shrink-0">
      <span className="grid h-9 w-9 place-items-center rounded-full text-[12px] font-bold text-white" style={{ background: p.colour }}>
        {p.initials}
      </span>
      <span className="absolute -bottom-0.5 -right-0.5 rounded-full ring-2 ring-white">
        <NetworkLogo kind={p.net} size={15} />
      </span>
    </span>
  );
}

const Ic = ({ d, size = 19 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const HEART = "M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z";
const BUBBLE = "M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.1A8 8 0 1 1 20 11.5z";
const SEND = "M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z";
const SAVE = "M6 3h12v18l-6-4-6 4z";
const THUMB = "M7 10v11H3V10h4zm0 0 4-7a2.5 2.5 0 0 1 2.5 3l-.8 4H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 21H7";

/** A post as it looks in a Facebook or Instagram feed. */
export function FeedCard({ p, playing = true, className = "" }: { p: FeedPost; playing?: boolean; className?: string }) {
  if (p.video) return <ReelCard p={p} playing={playing} className={className} />;
  const ig = p.net === "instagram";
  return (
    <article className={`flex w-[260px] shrink-0 flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.06),0_18px_40px_-22px_rgb(0_0_0/0.35)] ring-1 ring-black/[0.06] ${className}`}>
      <header className="flex items-center gap-2.5 px-3.5 pb-2 pt-3">
        <Avatar p={p} />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[13px] font-semibold text-ink">{p.biz}</div>
          <div className="text-[11px] text-subtle">{p.when}</div>
        </div>
        <span className="ml-auto text-[15px] leading-none tracking-wider text-subtle">···</span>
      </header>
      {!ig && (
        <div className="px-3.5 pb-2.5">
          <p className="line-clamp-2 text-[12.5px] leading-[1.4] text-ink-2">{p.caption}</p>
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={sized(p.img, 640)} alt={`Примерен пост: ${p.biz}`} loading="lazy" draggable={false} className="aspect-[4/5] w-full select-none object-cover" />
      {ig ? (
        <>
          <div className="flex items-center gap-3.5 px-3.5 pt-2.5 text-ink">
            <Ic d={HEART} />
            <Ic d={BUBBLE} />
            <Ic d={SEND} />
            <span className="ml-auto">
              <Ic d={SAVE} />
            </span>
          </div>
          <div className="px-3.5 pb-3 pt-1.5">
            <p className="line-clamp-2 text-[12.5px] leading-[1.4] text-ink-2">
              <b className="font-semibold text-ink">{p.biz.toLowerCase().replace(/\s+/g, "")}</b> {p.caption}
            </p>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-3 border-t border-line py-2 text-[11.5px] font-medium text-muted">
          <span className="flex items-center justify-center gap-1.5"><Ic d={THUMB} size={15} /> Харесвам</span>
          <span className="flex items-center justify-center gap-1.5"><Ic d={BUBBLE} size={15} /> Коментар</span>
          <span className="flex items-center justify-center gap-1.5"><Ic d={SEND} size={15} /> Сподели</span>
        </div>
      )}
    </article>
  );
}

/** A Reel in the feed: the video plays muted while it is on screen. */
function ReelCard({ p, playing, className = "" }: { p: FeedPost; playing: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (!playing) {
      v.pause();
      return;
    }
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.2 });
    io.observe(v);
    return () => io.disconnect();
  }, [playing]);
  return (
    <article className={`relative flex h-[476px] w-[260px] shrink-0 flex-col overflow-hidden rounded-[22px] bg-black shadow-[0_1px_2px_rgb(0_0_0/0.1),0_18px_40px_-20px_rgb(0_0_0/0.6)] ${className}`}>
      <video ref={ref} src={p.video} poster={sized(p.img, 640)} muted loop playsInline preload="none" className="absolute inset-0 h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.45)_0%,transparent_22%,transparent_58%,rgba(0,0,0,.75)_100%)]" />
      <header className="relative flex items-center gap-2.5 px-3.5 pt-3 text-white">
        <Avatar p={p} />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[13px] font-semibold">{p.biz}</div>
          <div className="text-[11px] text-white/70">{p.when}</div>
        </div>
        <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide backdrop-blur">Reel</span>
      </header>
      <div className="relative mt-auto flex items-end gap-3 p-3.5 text-white">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[12.5px] font-medium leading-[1.4]">{p.caption}</p>
        </div>
        <div className="flex flex-col items-center gap-3 pb-0.5">
          <Ic d={HEART} />
          <Ic d={BUBBLE} />
          <Ic d={SEND} />
        </div>
      </div>
      <span className="absolute left-3.5 top-[52px] inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
        <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M7 4.5v15l13-7.5z" />
        </svg>
        0:{String(p.seconds ?? 30).padStart(2, "0")}
      </span>
    </article>
  );
}

/**
 * The feed under the hero. On phones: a strip to swipe (an endless moving strip under a fade
 * mask is left blank by iPhone Safari). Wider screens: real posts drifting by, stopping on hover,
 * with soft white edges.
 */
export function FeedMarquee() {
  const loop = [...FEED, ...FEED];
  return (
    <>
      <div className="flex snap-x snap-mandatory items-start gap-3 overflow-x-auto scroll-px-5 px-5 py-6 [scrollbar-width:none] sm:hidden [&::-webkit-scrollbar]:hidden">
        {FEED.map((p, i) => (
          <FeedCard key={i} p={p} className="h-[476px] snap-center" />
        ))}
      </div>
      <div className="group relative hidden overflow-hidden py-6 sm:block">
        <div className="flex w-max animate-marquee items-start gap-5 group-hover:[animation-play-state:paused]" style={{ animationDuration: "90s" }}>
          {loop.map((p, i) => (
            <FeedCard key={i} p={p} className="lift h-[476px]" />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-[10%] bg-gradient-to-r from-white to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-[10%] bg-gradient-to-l from-white to-transparent" />
      </div>
    </>
  );
}

// The hero's words and the picture between them change together.
const HERO = [
  { word: "пекарната", img: FEED[0].img },
  { word: "салона", img: FEED[11].img },
  { word: "ресторанта", img: FEED[3].img },
  { word: "клиниката", img: FEED[2].img },
  { word: "кафенето", img: FEED[4].img },
  { word: "магазина", img: FEED[8].img },
  { word: "хотела", img: FEED[7].img },
  { word: "фитнеса", img: `${B}/samples/fitness-67RRuGprJNqhLRh2KpJyBhhjPQs7Y4.jpg` },
  { word: "автосервиза", img: FEED[6].img },
];

/** "Постове [visual] за пекарната ви." with the visual and the word changing together. */
export function HeroHeadline() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => (n + 1) % HERO.length), 2400);
    return () => window.clearInterval(id);
  }, []);
  return (
    <>
      Постове
      <span className="relative mx-[0.2em] inline-block h-[0.92em] w-[0.74em] align-[-0.1em]">
        {HERO.map((h, k) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={h.word}
            src={sized(h.img, 256)}
            alt=""
            aria-hidden
            className={`absolute inset-0 h-full w-full rounded-[0.14em] object-cover shadow-[0_10px_26px_-8px_rgb(0_0_0/0.45)] ring-[0.04em] ring-white transition-all duration-700 ease-out-expo ${k === i ? "rotate-[-7deg] scale-100 opacity-100" : "rotate-[6deg] scale-75 opacity-0"}`}
          />
        ))}
      </span>
      за <WordRotator words={HERO.map((h) => h.word)} index={i} className="text-primary" /> ви.
    </>
  );
}
