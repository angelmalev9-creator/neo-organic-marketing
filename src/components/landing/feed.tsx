"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { NetworkLogo } from "@/components/network-logo";
import { WordRotator } from "@/components/landing/word-rotator";
import { sized } from "@/lib/sample-img";
import { useAutoplay } from "./use-autoplay";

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
  /** A short moving preview, shown when the phone will not autoplay the video. */
  anim?: string;
  seconds?: number;
};
export const FEED: FeedPost[] = [
  { biz: "Златна питка", initials: "ЗП", colour: "#c98a2b", net: "instagram", when: "Пон 07:30", caption: "Топла закуска за целия екип, доставена до офиса преди 9:00. Поръчайте до 17:00 за утре сутрин ☕", img: `${B}/samples/bakery-FiHpVCvsSOX3rB9rwYM49CjJOGJE4m.jpg` },
  { biz: "Пулс Фитнес", initials: "ПФ", colour: "#e5322d", net: "instagram", when: "Reel · Пон 18:00", caption: "Първата тренировка с личен треньор е безплатна. Ела тази седмица.", img: `${B}/samples/reel-fitness2-thumb3-GJAvUsMZnhpQMG5j616CiV7Ef19WT4.jpg`, video: `${B}/reel/samples/reel-fitness2-rM0BaHWxRm9FzuX137rXkqSltxmYgr.mp4`, anim: `${B}/samples/reel-fitness2-anim8-ZHBqXWkz5lIHsBDtznXb0Mlc0PfDz7.webp`, seconds: 31 },
  { biz: "Дентал Арт", initials: "ДА", colour: "#14b8a6", net: "facebook_page", when: "Вто 10:00", caption: "Професионално избелване за един час, без болка и с видим резултат. Свободни часове тази седмица.", img: `${B}/samples/cal-dental2-lOGdIXmXqpvkzbVkkL801Krys11R7S.jpg` },
  { biz: "Терасата", initials: "Т", colour: "#e0782d", net: "instagram", when: "Вто 19:00", caption: "Вечеря с изглед към морето: сезонно меню всяка вечер от 18:00. Резервирайте маса за двама 🌅", img: `${B}/samples/restaurant-nGSmkXKtvoCMO68IIonzLri4yqwscE.jpg` },
  { biz: "Зърно", initials: "З", colour: "#7a4b2a", net: "facebook_page", when: "Сря 08:00", caption: "Новото ни зърно от Етиопия е тук: плодово и меко. Флат уайт за 3,20 € цялата седмица.", img: `${B}/samples/coffee-ApOfQ5wbTy11fS2KpZvMkgzhmFhb19.jpg` },
  { biz: "Терасата", initials: "Т", colour: "#e0782d", net: "facebook_page", when: "Reel · Сря 20:00", caption: "Залез, риба на скара и маса за двама. Ето една вечер при нас.", img: `${B}/samples/reel-restaurant-thumb3-C2SNwNAEQ2eG8cduac8SW2mBX9vEsY.jpg`, video: `${B}/reel/samples/reel-restaurant-rsYkRFYo1HuoeeAcTJdrB0bRu2t1Ea.mp4`, anim: `${B}/samples/reel-restaurant-anim8-jlLsI20TjX62EjvOI17JgnJjWAvbxe.webp`, seconds: 27 },
  { biz: "Мотор Про", initials: "МП", colour: "#e11d48", net: "facebook_page", when: "Чет 09:00", caption: "Смяна на масло и филтри за 30 минути, докато пиете кафе. Час за същия ден.", img: `${B}/samples/cal-oil2-Hwyst3n3HbwOnOktKAkGb9REfSbAcw.jpg` },
  { biz: "Боровец Шале", initials: "БШ", colour: "#0f766e", net: "instagram", when: "Чет 18:30", caption: "Стаи с камина на 5 минути от лифта. Зимните пакети със закуска вече са отворени ❄️", img: `${B}/samples/hotel-7o0Uf655s5hR4TBcc3hWnh63NyJbkS.jpg` },
  { biz: "Зелено", initials: "З", colour: "#16a34a", net: "instagram", when: "Пет 12:00", caption: "Любимите ти стайни растения с доставка до 24 часа, безплатна над 40 €. 🌿", img: `${B}/samples/plants-QI9akdUlobfkrdYF2zq1hAWmSGoOMi.jpg` },
  { biz: "Златна питка", initials: "ЗП", colour: "#c98a2b", net: "instagram", when: "Reel · Пет 07:00", caption: "Как се прави хлябът ни всяка сутрин, от тестото до витрината.", img: `${B}/samples/reel-bakery2-thumb3-FQrCFttRNgxJG8hu6VQN4DrGznGFwx.jpg`, video: `${B}/reel/samples/reel-bakery2-sKOIZTc7ZRDrSvrUnE34piFhbhMJ01.mp4`, anim: `${B}/samples/reel-bakery2-anim8-r0vCChcdvlGbWrhA5YJQR4ssBs76TU.webp`, seconds: 29 },
  { biz: "Баланс", initials: "Б", colour: "#1e3a8a", net: "facebook_page", when: "Съб 10:00", caption: "Годишна проверка на счетоводството преди края на годината. Запазете консултация.", img: `${B}/samples/accounting-Y7Yk9vALpynPZBLRYUPHzkt9LcUMia.jpg` },
  { biz: "Салон Лале", initials: "СЛ", colour: "#db2777", net: "instagram", when: "Нед 11:00", caption: "Нов цвят за празниците? Свободни часове в петък и събота ✨", img: `${B}/samples/beauty-OE1KpdtAguJJ8CKAtPBpz3SC7Am8kB.jpg` },
];

function Avatar({ p }: { p: FeedPost }) {
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-bold leading-none text-white" style={{ background: p.colour }}>
      {p.initials}
    </span>
  );
}

/** Where and when: the network's own logo, then the day and hour. */
function When({ p, light = false }: { p: FeedPost; light?: boolean }) {
  return (
    <div className={`flex items-center gap-1 text-[11px] ${light ? "text-white/75" : "text-subtle"}`}>
      <NetworkLogo kind={p.net} size={12} />
      <span className="truncate">{p.when}</span>
    </div>
  );
}

const Ic = ({ d, size = 19, fill = "none", className = "" }: { d: string; size?: number; fill?: string; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
    <path d={d} />
  </svg>
);
const HEART = "M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z";
const BUBBLE = "M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.1A8 8 0 1 1 20 11.5z";
const SEND = "M21 3 10 14M21 3l-7 18-4-7-7-4 18-7z";
const SAVE = "M6 3h12v18l-6-4-6 4z";
const THUMB = "M7 10v11H3V10h4zm0 0 4-7a2.5 2.5 0 0 1 2.5 3l-.8 4H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 21H7";

// Same numbers on the server and in the browser: each post's counts start from its own seed.
const seedOf = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const fmt = new Intl.NumberFormat("bg-BG");
const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",")} хил.` : String(n));

/** True while the element is on screen (and the tab is open). */
function useOnScreen<T extends Element>(threshold = 0.35) {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, on] as const;
}

/** Likes that keep coming in while the post is on screen; `beat` changes with every new one. */
function useLikes(seed: number, base: number, on: boolean) {
  const [n, setN] = useState(base);
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const every = 1700 + (seed % 7) * 230;
    const first = window.setTimeout(() => setBeat((b) => b + 1), 500 + (seed % 5) * 160);
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setN((v) => v + 1 + ((v + seed) % 3));
      setBeat((b) => b + 1);
    }, every);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [on, seed]);
  return { n: n + (beat ? 1 : 0), beat };
}

/** A post as it looks in a Facebook or Instagram feed, with likes coming in while it is seen. */
export function FeedCard({ p, playing = true, className = "" }: { p: FeedPost; playing?: boolean; className?: string }) {
  if (p.video) return <ReelCard p={p} playing={playing} className={className} />;
  return <PhotoCard p={p} live={playing} className={className} />;
}

function PhotoCard({ p, live, className }: { p: FeedPost; live: boolean; className: string }) {
  const ig = p.net === "instagram";
  const seed = seedOf(p.img);
  const [ref, seen] = useOnScreen<HTMLElement>();
  const { n, beat } = useLikes(seed, ig ? 640 + (seed % 2400) : 90 + (seed % 380), live && seen);
  const comments = 6 + (seed % 38);
  const liked = beat > 0;
  return (
    <article ref={ref} className={`flex w-[260px] shrink-0 flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.06),0_18px_40px_-22px_rgb(0_0_0/0.35)] ring-1 ring-black/[0.06] ${className}`}>
      <header className="flex items-center gap-2.5 px-3.5 pb-2 pt-3">
        <Avatar p={p} />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[13px] font-semibold text-ink">{p.biz}</div>
          <When p={p} />
        </div>
        <span className="ml-auto text-[15px] leading-none tracking-wider text-subtle">···</span>
      </header>
      {!ig && (
        <div className="px-3.5 pb-2.5">
          <p className="line-clamp-2 text-[12.5px] leading-[1.4] text-ink-2">{p.caption}</p>
        </div>
      )}
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sized(p.img, 640)} alt={`Примерен пост: ${p.biz}`} loading="lazy" draggable={false} className="aspect-[4/5] w-full select-none object-cover" />
        {/* Every few likes, the heart a double tap shows on Instagram (a thumb on Facebook). */}
        {beat > 0 && beat % 3 === 1 && (
          <span key={beat} className="pointer-events-none absolute inset-0 grid animate-like-burst place-items-center">
            {ig ? (
              <Ic d={HEART} size={92} fill="#fff" className="text-white drop-shadow-[0_6px_18px_rgb(0_0_0/0.35)]" />
            ) : (
              <span className="grid h-20 w-20 place-items-center rounded-full bg-[#0866ff] text-white shadow-[0_10px_30px_-8px_rgb(8_102_255/0.8)]">
                <Ic d={THUMB} size={40} fill="#fff" />
              </span>
            )}
          </span>
        )}
      </div>
      {ig ? (
        <>
          <div className="flex items-center gap-3.5 px-3.5 pt-2.5 text-ink">
            <span key={beat} className={liked ? "animate-like-pop text-[#ff3040]" : ""}>
              <Ic d={HEART} fill={liked ? "currentColor" : "none"} />
            </span>
            <Ic d={BUBBLE} />
            <Ic d={SEND} />
            <span className="ml-auto">
              <Ic d={SAVE} />
            </span>
          </div>
          <div className="px-3.5 pb-3 pt-1.5">
            <div className="text-[12.5px] font-semibold text-ink">
              <span key={n} className="inline-block animate-count-tick tabular-nums">{fmt.format(n)}</span> харесвания
            </div>
            <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-[1.4] text-ink-2">
              <b className="font-semibold text-ink">{p.biz.toLowerCase().replace(/\s+/g, "")}</b> {p.caption}
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between px-3.5 py-2 text-[11.5px] text-muted">
            <span className="flex items-center gap-1.5">
              <span className="flex -space-x-1">
                <span className="grid h-[17px] w-[17px] place-items-center rounded-full bg-[#0866ff] text-white ring-2 ring-white">
                  <Ic d={THUMB} size={9} fill="#fff" />
                </span>
                <span className="grid h-[17px] w-[17px] place-items-center rounded-full bg-[#f33e58] text-white ring-2 ring-white">
                  <Ic d={HEART} size={9} fill="#fff" />
                </span>
              </span>
              <span key={n} className="inline-block animate-count-tick tabular-nums">{fmt.format(n)}</span>
            </span>
            <span>{comments} коментара</span>
          </div>
          <div className="grid grid-cols-3 border-t border-line py-2 text-[11.5px] font-medium text-muted">
            <span key={beat} className={`flex items-center justify-center gap-1.5 ${liked ? "animate-like-pop text-[#0866ff]" : ""}`}>
              <Ic d={THUMB} size={15} fill={liked ? "currentColor" : "none"} /> Харесвам
            </span>
            <span className="flex items-center justify-center gap-1.5"><Ic d={BUBBLE} size={15} /> Коментар</span>
            <span className="flex items-center justify-center gap-1.5"><Ic d={SEND} size={15} /> Сподели</span>
          </div>
        </>
      )}
    </article>
  );
}

/** A Reel in the feed: the video plays muted while it is on screen and hearts float up. */
function ReelCard({ p, playing, className = "" }: { p: FeedPost; playing: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const seed = seedOf(p.img);
  const [box, seen] = useOnScreen<HTMLElement>(0.2);
  const { n, beat } = useLikes(seed, 1800 + (seed % 9000), playing && seen);
  const { blocked, start } = useAutoplay(ref, playing && seen);
  // The last few hearts, each rising from the like button and then gone.
  const hearts = beat ? [beat - 2, beat - 1, beat].filter((b) => b > 0) : [];
  return (
    <article
      ref={box}
      onClick={blocked ? start : undefined}
      className={`relative flex h-[492px] w-[260px] shrink-0 flex-col overflow-hidden rounded-[22px] bg-black shadow-[0_1px_2px_rgb(0_0_0/0.1),0_18px_40px_-20px_rgb(0_0_0/0.6)] ${className}`}
    >
      <video ref={ref} src={p.video} poster={sized(p.img, 640)} muted loop playsInline preload="none" className="absolute inset-0 h-full w-full object-cover" />
      {blocked && p.anim && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.anim} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
      )}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.45)_0%,transparent_22%,transparent_58%,rgba(0,0,0,.75)_100%)]" />
      <header className="relative flex items-center gap-2.5 px-3.5 pt-3 text-white">
        <Avatar p={p} />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[13px] font-semibold">{p.biz}</div>
          <When p={p} light />
        </div>
        <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide">Reel</span>
      </header>
      <span className="relative ml-3.5 mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-semibold text-white">
        <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M7 4.5v15l13-7.5z" />
        </svg>
        0:{String(p.seconds ?? 30).padStart(2, "0")}
      </span>
      <div className="relative mt-auto flex items-end gap-3 p-3.5 text-white">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[12.5px] font-medium leading-[1.4]">{p.caption}</p>
        </div>
        <div className="relative flex flex-col items-center gap-2.5 pb-0.5 text-[10.5px] font-semibold">
          {hearts.map((h) => (
            <span key={h} className="pointer-events-none absolute -top-2 left-1/2 animate-heart-float text-[#ff3040]" style={{ marginLeft: ((h * 37) % 28) - 14 }}>
              <Ic d={HEART} size={18} fill="currentColor" />
            </span>
          ))}
          <span className="flex flex-col items-center">
            <span key={beat} className={beat ? "animate-like-pop text-[#ff3040]" : ""}>
              <Ic d={HEART} size={22} fill={beat ? "currentColor" : "none"} />
            </span>
            <span className="tabular-nums">{short(n)}</span>
          </span>
          <span className="flex flex-col items-center">
            <Ic d={BUBBLE} size={20} />
            <span className="tabular-nums">{12 + (seed % 140)}</span>
          </span>
          <Ic d={SEND} size={20} />
        </div>
      </div>
    </article>
  );
}

/** A strip to swipe that also moves on by itself, one post at a time, until it is touched. */
function AutoStrip({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    let pausedUntil = 0;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    const pause = () => (pausedUntil = Date.now() + 7000);
    el.addEventListener("touchstart", pause, { passive: true });
    el.addEventListener("pointerdown", pause);
    el.addEventListener("wheel", pause, { passive: true });
    const id = window.setInterval(() => {
      if (!visible || document.hidden || Date.now() < pausedUntil) return;
      const cards = Array.from(el.children) as HTMLElement[];
      const centre = el.scrollLeft + el.clientWidth / 2;
      const now = cards.reduce((best, c, i) => (Math.abs(c.offsetLeft + c.offsetWidth / 2 - centre) < Math.abs(cards[best].offsetLeft + cards[best].offsetWidth / 2 - centre) ? i : best), 0);
      const next = cards[(now + 1) % cards.length];
      el.scrollTo({ left: next.offsetLeft - (el.clientWidth - next.offsetWidth) / 2, behavior: "smooth" });
    }, 3200);
    return () => {
      window.clearInterval(id);
      io.disconnect();
      el.removeEventListener("touchstart", pause);
      el.removeEventListener("pointerdown", pause);
      el.removeEventListener("wheel", pause);
    };
  }, []);
  return (
    <div ref={ref} className="relative flex snap-x snap-mandatory items-start gap-3 overflow-x-auto scroll-px-5 px-5 py-6 [scrollbar-width:none] sm:hidden [&::-webkit-scrollbar]:hidden">
      {children}
    </div>
  );
}

/**
 * The feed under the hero. On phones: a strip that moves on by itself and can be swiped (an
 * endless moving strip under a fade mask is left blank by iPhone Safari). Wider screens: real
 * posts drifting by, stopping on hover, with soft white edges.
 */
export function FeedMarquee() {
  const loop = [...FEED, ...FEED];
  return (
    <>
      <AutoStrip>
        {FEED.map((p, i) => (
          <FeedCard key={i} p={p} className="h-[492px] snap-center" />
        ))}
      </AutoStrip>
      <div className="group relative hidden overflow-hidden py-6 sm:block">
        <div className="flex w-max animate-marquee items-start gap-5 group-hover:[animation-play-state:paused]" style={{ animationDuration: "90s" }}>
          {loop.map((p, i) => (
            <FeedCard key={i} p={p} className="lift h-[492px]" />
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
