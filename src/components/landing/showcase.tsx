"use client";
import { useEffect, useRef, useState } from "react";
import { sized } from "@/lib/sample-img";
import { useAutoplay } from "./use-autoplay";

// Real visuals and Reels made by the platform's engine for example businesses (fictional
// names): the AI picked the layout, wrote the words, painted the picture and checked it.
const B = "https://tkrbqlpy6dasvct2.public.blob.vercel-storage.com";
export const SAMPLE_VISUALS = [
  { biz: "Пекарна", src: `${B}/samples/bakery-FiHpVCvsSOX3rB9rwYM49CjJOGJE4m.jpg` },
  { biz: "Дентално студио", src: `${B}/samples/cal-dental2-lOGdIXmXqpvkzbVkkL801Krys11R7S.jpg` },
  { biz: "Ресторант", src: `${B}/samples/restaurant-nGSmkXKtvoCMO68IIonzLri4yqwscE.jpg` },
  { biz: "Кафе", src: `${B}/samples/coffee-ApOfQ5wbTy11fS2KpZvMkgzhmFhb19.jpg` },
  { biz: "Фитнес", src: `${B}/samples/fitness-67RRuGprJNqhLRh2KpJyBhhjPQs7Y4.jpg` },
  { biz: "Автосервиз", src: `${B}/samples/cal-oil2-Hwyst3n3HbwOnOktKAkGb9REfSbAcw.jpg` },
  { biz: "Хотел", src: `${B}/samples/hotel-7o0Uf655s5hR4TBcc3hWnh63NyJbkS.jpg` },
  { biz: "Онлайн магазин", src: `${B}/samples/plants-QI9akdUlobfkrdYF2zq1hAWmSGoOMi.jpg` },
  { biz: "Счетоводство", src: `${B}/samples/accounting-Y7Yk9vALpynPZBLRYUPHzkt9LcUMia.jpg` },
  { biz: "Салон за красота", src: `${B}/samples/beauty-OE1KpdtAguJJ8CKAtPBpz3SC7Am8kB.jpg` },
];
export const SAMPLE_REELS = [
  { biz: "Пекарна", video: `${B}/reel/samples/reel-bakery2-sKOIZTc7ZRDrSvrUnE34piFhbhMJ01.mp4`, anim: `${B}/samples/reel-bakery2-anim8-r0vCChcdvlGbWrhA5YJQR4ssBs76TU.webp`, cover: `${B}/samples/reel-bakery2-thumb3-FQrCFttRNgxJG8hu6VQN4DrGznGFwx.jpg` },
  { biz: "Ресторант", video: `${B}/reel/samples/reel-restaurant-rsYkRFYo1HuoeeAcTJdrB0bRu2t1Ea.mp4`, anim: `${B}/samples/reel-restaurant-anim8-jlLsI20TjX62EjvOI17JgnJjWAvbxe.webp`, cover: `${B}/samples/reel-restaurant-thumb3-C2SNwNAEQ2eG8cduac8SW2mBX9vEsY.jpg` },
  { biz: "Фитнес", video: `${B}/reel/samples/reel-fitness2-rM0BaHWxRm9FzuX137rXkqSltxmYgr.mp4`, anim: `${B}/samples/reel-fitness2-anim8-ZHBqXWkz5lIHsBDtznXb0Mlc0PfDz7.webp`, cover: `${B}/samples/reel-fitness2-thumb3-GJAvUsMZnhpQMG5j616CiV7Ef19WT4.jpg` },
];

// A month of posts for the "how it works" calendar: every one different (made by the platform
// for example businesses), the Reels shown by their cover.
const CAL = (name: string) => `${B}/samples/${name}.jpg`;
export const PLAN_VISUALS: { src: string; net: "facebook" | "instagram" | "reel" }[] = [
  { src: SAMPLE_VISUALS[0].src, net: "instagram" },
  { src: CAL("cal-yoga-oes5oOTGCXDc34DfaJU3LgEWpKPPZO"), net: "facebook" },
  { src: SAMPLE_VISUALS[1].src, net: "facebook" },
  { src: SAMPLE_REELS[1].cover, net: "reel" },
  { src: CAL("cal-pizza-wNtMSBWKPUGTcQ2nmqnSeTZPulbNE5"), net: "instagram" },
  { src: SAMPLE_VISUALS[3].src, net: "facebook" },
  { src: CAL("cal-carwash-NOG6apaOSvkZY8kf6tpxQna6hdoThC"), net: "instagram" },
  { src: SAMPLE_VISUALS[6].src, net: "instagram" },
  { src: CAL("cal-english2-5ogNPdou4hSbawbcc4pVwPWbFHR9L8"), net: "facebook" },
  { src: SAMPLE_VISUALS[9].src, net: "instagram" },
  { src: CAL("cal-vet-FuOOvpJBXBQ3boOfHYhyrK7gpuijzC"), net: "facebook" },
  { src: SAMPLE_REELS[2].cover, net: "reel" },
  { src: SAMPLE_VISUALS[5].src, net: "facebook" },
  { src: CAL("cal-flowers-8TzLzfRneW0n7ccrzI2X6swXjU24PY"), net: "instagram" },
  { src: SAMPLE_VISUALS[8].src, net: "facebook" },
  { src: CAL("cal-shoes-D84KyUPvl4nbiYFXRUELyQQNRp5Xwr"), net: "instagram" },
  { src: SAMPLE_VISUALS[2].src, net: "instagram" },
  { src: CAL("cal-bath2-ZE4VNu0FTaGuPJZr6EeMSsCfO5Rw1U"), net: "facebook" },
  { src: SAMPLE_REELS[0].cover, net: "reel" },
  { src: CAL("cal-cakes-Wrsfz7Z0bRKdG5OB8KXEmcxmVGeXSA"), net: "instagram" },
  { src: SAMPLE_VISUALS[4].src, net: "facebook" },
  { src: CAL("cal-barber-gdj5SlvwDYhQUM1hI1aHCA6EPSfck8"), net: "instagram" },
  { src: SAMPLE_VISUALS[7].src, net: "facebook" },
];

/** A strip of real visuals that moves slowly (stops on hover). */
export function VisualMarquee({ reverse = false, offset = 0 }: { reverse?: boolean; offset?: number }) {
  const list = [...SAMPLE_VISUALS.slice(offset), ...SAMPLE_VISUALS.slice(0, offset)];
  const loop = [...list, ...list];
  return (
    <div className="mask-fade-x group overflow-hidden py-3">
      <div className="flex w-max animate-marquee gap-5 group-hover:[animation-play-state:paused]" style={{ animationDuration: "80s", animationDirection: reverse ? "reverse" : "normal" }}>
        {loop.map((v, i) => (
          <figure key={i} className="w-[220px] shrink-0 sm:w-[260px]">
            <div className="overflow-hidden rounded-[22px] bg-canvas shadow-float ring-1 ring-black/[0.05]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sized(v.src, 640)} alt={`Примерна визия: ${v.biz}`} loading="lazy" className="aspect-[4/5] w-full object-cover" />
            </div>
            <figcaption className="mt-2.5 text-center text-[13px] font-medium text-muted">{v.biz}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

function ReelPhone({ video, cover, biz, anim, big = false }: { video: string; cover: string; biz: string; anim?: string; big?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [sound, setSound] = useState(false);
  const [seen, setSeen] = useState(false);
  // Plays only while on screen, muted, like a feed; a tap turns the voice on (one video at a time).
  const { blocked } = useAutoplay(ref, seen);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 });
    io.observe(v);
    const quiet = (e: Event) => {
      if ((e as CustomEvent<HTMLVideoElement>).detail !== v) {
        v.muted = true;
        delete v.dataset.sound;
        setSound(false);
      }
    };
    window.addEventListener("reel-sound", quiet);
    return () => {
      io.disconnect();
      window.removeEventListener("reel-sound", quiet);
    };
  }, []);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    // A phone that would not autoplay plays it now, with the voice, because this is a tap.
    const on = v.muted || blocked;
    v.muted = !on;
    if (on) {
      v.dataset.sound = "1";
      v.currentTime = 0;
      void v.play().catch(() => {});
      window.dispatchEvent(new CustomEvent("reel-sound", { detail: v }));
    } else delete v.dataset.sound;
    setSound(on);
  };
  return (
    <figure className={`shrink-0 ${big ? "w-[250px] sm:w-[290px]" : "w-[210px] sm:w-[240px]"}`}>
      <div className="rounded-[42px] bg-[#0b0b0d] p-[9px] shadow-[0_2px_4px_rgb(0_0_0/0.1),0_40px_80px_-30px_rgb(0_0_0/0.5)] ring-1 ring-black/40">
        <button type="button" onClick={toggle} aria-label={sound ? "Спри звука" : "Пусни звука"} className="relative block w-full overflow-hidden rounded-[34px] bg-black">
          <video ref={ref} src={video} poster={sized(cover, 640)} muted loop playsInline preload="none" className="aspect-[9/16] w-full object-cover" />
          {blocked && !sound && anim && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={anim} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
          )}
          <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">Reel · {biz}</span>
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M11 5 6 9H2v6h4l5 4V5z" />
              {sound ? <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /> : <path d="m22 9-6 6M16 9l6 6" />}
            </svg>
            {sound ? "Звук" : "Пусни звука"}
          </span>
        </button>
      </div>
    </figure>
  );
}

/** Three phones playing Reels the engine made: voice-over, captions, cuts and transitions. */
export function ReelsShowcase() {
  return (
    <div className="flex snap-x snap-mandatory items-end justify-start gap-4 overflow-x-auto scroll-px-5 px-5 pb-4 [scrollbar-width:none] sm:justify-center sm:gap-8">
      <div className="order-2 snap-center sm:order-1">
        <ReelPhone {...SAMPLE_REELS[1]} />
      </div>
      <div className="order-1 snap-center sm:order-2">
        <ReelPhone {...SAMPLE_REELS[0]} big />
      </div>
      <div className="order-3 snap-center">
        <ReelPhone {...SAMPLE_REELS[2]} />
      </div>
    </div>
  );
}
