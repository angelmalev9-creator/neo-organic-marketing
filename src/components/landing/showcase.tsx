"use client";
import { useEffect, useRef } from "react";

// Real visuals and Reels made by the platform's engine for example businesses (fictional
// names): the AI picked the layout, wrote the words, painted the picture and checked it.
const B = "https://tkrbqlpy6dasvct2.public.blob.vercel-storage.com";
export const SAMPLE_VISUALS = [
  { biz: "Пекарна", src: `${B}/samples/bakery-FiHpVCvsSOX3rB9rwYM49CjJOGJE4m.jpg` },
  { biz: "Дентално студио", src: `${B}/samples/dental-4rMqzWgt0KBSZAqztjlhd3AKKk98Pr.jpg` },
  { biz: "Ресторант", src: `${B}/samples/restaurant-nGSmkXKtvoCMO68IIonzLri4yqwscE.jpg` },
  { biz: "Кафе", src: `${B}/samples/coffee-ApOfQ5wbTy11fS2KpZvMkgzhmFhb19.jpg` },
  { biz: "Фитнес", src: `${B}/samples/fitness-67RRuGprJNqhLRh2KpJyBhhjPQs7Y4.jpg` },
  { biz: "Автосервиз", src: `${B}/samples/auto-KTP65uE92wKrE7mlVIpRrURyQLa4ay.jpg` },
  { biz: "Хотел", src: `${B}/samples/hotel-7o0Uf655s5hR4TBcc3hWnh63NyJbkS.jpg` },
  { biz: "Онлайн магазин", src: `${B}/samples/plants-QI9akdUlobfkrdYF2zq1hAWmSGoOMi.jpg` },
  { biz: "Счетоводство", src: `${B}/samples/accounting-Y7Yk9vALpynPZBLRYUPHzkt9LcUMia.jpg` },
  { biz: "Салон за красота", src: `${B}/samples/beauty-OE1KpdtAguJJ8CKAtPBpz3SC7Am8kB.jpg` },
];
export const SAMPLE_REELS = [
  { biz: "Пекарна", video: `${B}/reel/samples/reel-bakery2-sKOIZTc7ZRDrSvrUnE34piFhbhMJ01.mp4`, cover: `${B}/reel/samples/reel-bakery2-cover-GhQj28nPLDH0yI2y7NoOgoT8kkgv9z.jpg` },
  { biz: "Ресторант", video: `${B}/reel/samples/reel-restaurant-rsYkRFYo1HuoeeAcTJdrB0bRu2t1Ea.mp4`, cover: `${B}/reel/samples/reel-restaurant-cover-Gn6WgGSNALJjBGn6p0ePC19eBbafdE.jpg` },
  { biz: "Фитнес", video: `${B}/reel/samples/reel-fitness2-rM0BaHWxRm9FzuX137rXkqSltxmYgr.mp4`, cover: `${B}/reel/samples/reel-fitness2-cover-RUBTwUBsGW3210TeO5cVk6ajPzuoHv.jpg` },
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
              <img src={v.src} alt={`Примерна визия: ${v.biz}`} loading="lazy" className="aspect-[4/5] w-full object-cover" />
            </div>
            <figcaption className="mt-2.5 text-center text-[13px] font-medium text-muted">{v.biz}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

function ReelPhone({ video, cover, biz, big = false }: { video: string; cover: string; biz: string; big?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  // Plays only while on screen, muted, like a feed.
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.3 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <figure className={`shrink-0 ${big ? "w-[250px] sm:w-[290px]" : "w-[210px] sm:w-[240px]"}`}>
      <div className="rounded-[42px] bg-[#0b0b0d] p-[9px] shadow-[0_2px_4px_rgb(0_0_0/0.1),0_40px_80px_-30px_rgb(0_0_0/0.5)] ring-1 ring-black/40">
        <div className="relative overflow-hidden rounded-[34px] bg-black">
          <video ref={ref} src={video} poster={cover} muted loop playsInline preload="metadata" className="aspect-[9/16] w-full object-cover" />
          <span className="absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">Reel · {biz}</span>
        </div>
      </div>
    </figure>
  );
}

/** Three phones playing Reels the engine made: voice-over, captions, cuts and transitions. */
export function ReelsShowcase() {
  return (
    <div className="flex items-end justify-center gap-4 overflow-x-auto px-5 pb-4 sm:gap-8 [scrollbar-width:none]">
      <ReelPhone {...SAMPLE_REELS[1]} />
      <ReelPhone {...SAMPLE_REELS[0]} big />
      <ReelPhone {...SAMPLE_REELS[2]} />
    </div>
  );
}
