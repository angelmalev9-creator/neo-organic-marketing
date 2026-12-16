"use client";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand";
import { CountUp, Tilt } from "@/components/motion";
import { IconBubble, IconCalendar, IconCheck, IconHeart, IconMessage, IconPage, IconPlay, IconReel, IconSend, IconTarget } from "@/components/icons";

const POSTS = [
  {
    channel: "Instagram Reel",
    kind: "reel",
    time: "09:00",
    title: "3 грешки, които ви струват клиенти",
    hook: "Повечето бизнеси правят поне една от тях…",
    bg: "linear-gradient(150deg,#ffd9e3 0%,#ffeccd 48%,#d3efff 100%)",
    likes: 1284,
    comments: 96,
  },
  {
    channel: "Facebook Reel",
    kind: "reel",
    time: "13:00",
    title: "Един ден при нас, отвътре",
    hook: "Ето как се прави всичко, стъпка по стъпка.",
    bg: "linear-gradient(150deg,#dcfce7 0%,#c9f7ef 48%,#dbeafe 100%)",
    likes: 932,
    comments: 61,
  },
  {
    channel: "Facebook пост",
    kind: "page",
    time: "18:30",
    title: "Преди и след: 30 дни",
    hook: "Резултатът говори сам. Пишете ни за среща.",
    bg: "linear-gradient(150deg,#ede9fe 0%,#fce7f3 50%,#fef3c7 100%)",
    likes: 2107,
    comments: 148,
  },
] as const;

const MESSAGES = ["„Здравейте, колко струва?“", "„Имате ли свободен час утре?“", "„Може ли повече информация?“"];

type Status = "scheduled" | "publishing" | "published";

function StatusChip({ s }: { s: Status }) {
  if (s === "published")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
        <IconCheck size={11} strokeWidth={3} /> Публикувано
      </span>
    );
  if (s === "publishing")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-semibold text-info">
        <span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" /> Публикува се
      </span>
    );
  return <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] font-semibold text-muted">По график</span>;
}

export function HeroVisual() {
  const [tick, setTick] = useState(1);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1800);
    return () => window.clearInterval(id);
  }, []);

  const step = Math.floor(tick / 2) % POSTS.length;
  const published = tick % 2 === 1;
  const statusOf = (i: number): Status => (i < step ? "published" : i === step ? (published ? "published" : "publishing") : "scheduled");
  const followers = 12480 + tick * 23;
  const message = MESSAGES[Math.floor(tick / 2) % MESSAGES.length];

  return (
    <div className="relative mx-auto h-[560px] w-full max-w-[1080px] sm:h-[640px]">
      {/* soft glow under the phone */}
      <div className="pointer-events-none absolute left-1/2 top-[46%] h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(10,132,255,0.16),rgba(48,209,88,0.08)_45%,transparent_70%)] blur-2xl" />

      {/* Phone */}
      <div className="absolute left-1/2 top-0 origin-top -translate-x-1/2 scale-[0.86] sm:scale-100">
        <Tilt max={7}>
          <div className="relative h-[612px] w-[300px] rounded-[54px] bg-[#e9e9ee] p-[9px] shadow-[0_50px_100px_-30px_rgba(0,0,0,0.35),0_0_0_1px_rgba(0,0,0,0.07),inset_0_0_0_1.5px_rgba(255,255,255,0.9)]">
            <div className="relative h-full w-full overflow-hidden rounded-[46px] bg-white">
              {/* status bar */}
              <div className="relative z-20 flex h-12 items-center justify-between px-7 pt-1 text-[13px] font-semibold text-ink">
                <span>9:41</span>
                <span className="absolute left-1/2 top-2.5 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-black" />
                <span className="flex items-center gap-1">
                  <span className="flex items-end gap-[2px]">
                    <i className="block h-1.5 w-[3px] rounded-sm bg-ink" />
                    <i className="block h-2 w-[3px] rounded-sm bg-ink" />
                    <i className="block h-2.5 w-[3px] rounded-sm bg-ink" />
                    <i className="block h-3 w-[3px] rounded-sm bg-ink" />
                  </span>
                  <span className="ml-1 h-3 w-6 rounded-[4px] border border-ink/40 p-[1.5px]">
                    <span className="block h-full w-4/5 rounded-[2px] bg-ink" />
                  </span>
                </span>
              </div>

              {/* posts */}
              <div className="absolute inset-x-0 bottom-0 top-12">
                {POSTS.map((p, i) => {
                  const d = (i - step + POSTS.length) % POSTS.length;
                  const style =
                    d === 0
                      ? { transform: "translateY(0) scale(1)", opacity: 1, filter: "blur(0)" }
                      : d === 1
                        ? { transform: "translateY(104%) scale(0.96)", opacity: 0, filter: "blur(6px)" }
                        : { transform: "translateY(-30%) scale(0.92)", opacity: 0, filter: "blur(8px)" };
                  const active = d === 0;
                  return (
                    <div key={p.title} className="post-slide absolute inset-0 px-3" style={style} aria-hidden={!active}>
                      <div className="flex items-center gap-2 px-1 pb-2.5 pt-1">
                        <BrandMark size={30} />
                        <div className="min-w-0 leading-tight">
                          <div className="text-[13px] font-semibold text-ink">вашият.бизнес</div>
                          <div className="text-[11px] text-subtle">{p.channel}</div>
                        </div>
                        <span className="ml-auto text-lg leading-none text-subtle">···</span>
                      </div>
                      <div className="relative h-[330px] overflow-hidden rounded-[26px]" style={{ background: p.bg }}>
                        <span className="absolute -left-10 top-10 h-40 w-40 animate-drift-a rounded-full bg-white/50 blur-2xl" />
                        <span className="absolute -right-8 bottom-6 h-44 w-44 animate-drift-b rounded-full bg-white/40 blur-2xl" />
                        <span className="glass absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink">
                          {p.kind === "reel" ? <IconReel size={13} /> : <IconPage size={13} />} {p.channel}
                        </span>
                        <span className="glass absolute left-1/2 top-[42%] grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-ink shadow-pop">
                          <IconPlay size={22} className="translate-x-[1px]" />
                        </span>
                        <div className="absolute inset-x-4 bottom-4 text-[22px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink">{p.title}</div>
                      </div>
                      <div className="flex items-center gap-4 px-1.5 pt-3 text-ink">
                        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                          <IconHeart size={20} className={active && published ? "fill-[#ff2d55] text-[#ff2d55] transition-colors duration-500" : "transition-colors duration-500"} />
                          <CountUp value={active && published ? p.likes : Math.round(p.likes * 0.72)} />
                        </span>
                        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                          <IconBubble size={19} />
                          <CountUp value={active && published ? p.comments : Math.round(p.comments * 0.6)} />
                        </span>
                        <IconSend size={19} />
                      </div>
                      <p className="px-1.5 pt-2 text-[13px] leading-snug text-ink-2">
                        <b className="font-semibold text-ink">вашият.бизнес</b> {p.hook}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* auto-publish status pill */}
              <div className="absolute inset-x-0 bottom-5 z-20 flex justify-center">
                <span
                  className={`glass inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12px] font-semibold shadow-pop ring-1 ring-black/[0.05] transition-colors duration-500 ${
                    published ? "text-success" : "text-info"
                  }`}
                >
                  {published ? (
                    <IconCheck size={14} strokeWidth={3} />
                  ) : (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  )}
                  {published ? "Публикувано автоматично" : "Публикува се по график…"}
                </span>
              </div>
            </div>
          </div>
        </Tilt>
      </div>

      {/* Left: today's queue */}
      <div className="absolute left-0 top-20 hidden w-[300px] lg:block">
        <div className="animate-float-slow">
          <div className="glass rounded-[26px] p-4 shadow-float ring-1 ring-black/[0.05]">
            <div className="flex items-center justify-between px-1">
              <div>
                <div className="text-[14px] font-semibold text-ink">Опашка за днес</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-green opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-green" />
                  </span>
                  Автопилотът е включен
                </div>
              </div>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-canvas text-ink-2">
                <IconCalendar size={17} />
              </span>
            </div>
            <ul className="mt-3 space-y-1.5">
              {POSTS.map((p, i) => {
                const s = statusOf(i);
                return (
                  <li
                    key={p.title}
                    className={`flex items-center gap-3 rounded-2xl px-2.5 py-2 transition-all duration-700 ease-out-expo ${i === step ? "bg-white shadow-card" : ""}`}
                  >
                    <span className="h-10 w-10 shrink-0 rounded-xl ring-1 ring-black/[0.05]" style={{ background: p.bg }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-ink">{p.title}</div>
                      <div className="text-[11px] text-muted">
                        {p.channel} · {p.time}
                      </div>
                    </div>
                    <StatusChip s={s} />
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* Right: followers */}
      <div className="absolute right-0 top-6 hidden w-[264px] lg:block">
        <div className="animate-float">
          <div className="glass rounded-[26px] p-5 shadow-float ring-1 ring-black/[0.05]">
            <div className="flex items-center justify-between text-[13px] font-medium text-muted">
              Последователи
              <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">расте</span>
            </div>
            <div className="mt-1 text-[38px] font-semibold tracking-[-0.04em] text-ink">
              <CountUp value={followers} duration={1600} />
            </div>
            <svg viewBox="0 0 220 64" className="mt-2 h-16 w-full overflow-visible" aria-hidden="true">
              <defs>
                <linearGradient id="spark" x1="0" x2="1">
                  <stop offset="0%" stopColor="#30d158" />
                  <stop offset="55%" stopColor="#00c7be" />
                  <stop offset="100%" stopColor="#0a84ff" />
                </linearGradient>
                <linearGradient id="sparkFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#0a84ff" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#0a84ff" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 56 C 22 54, 34 48, 52 46 S 86 40, 102 34 S 136 30, 152 22 S 190 12, 220 6 L 220 64 L 0 64 Z" fill="url(#sparkFill)" />
              <path
                d="M0 56 C 22 54, 34 48, 52 46 S 86 40, 102 34 S 136 30, 152 22 S 190 12, 220 6"
                fill="none"
                stroke="url(#spark)"
                strokeWidth="3"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1"
                className="animate-draw"
              />
              <circle cx="220" cy="6" r="4.5" fill="#0a84ff" />
              <circle cx="220" cy="6" r="4.5" fill="#0a84ff" className="origin-[220px_6px] animate-pulse-ring" />
            </svg>
            <div className="mt-3 flex items-center gap-2">
              <div className="flex -space-x-2">
                {["#ffd9e3", "#dcfce7", "#dbeafe", "#ede9fe"].map((c) => (
                  <span key={c} className="h-7 w-7 rounded-full ring-2 ring-white" style={{ background: `linear-gradient(140deg, ${c}, #ffffff)` }} />
                ))}
              </div>
              <span className="text-[12px] font-medium text-muted">нови хора от Reels</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right bottom: new client message */}
      <div
        className={`absolute bottom-14 right-1 z-10 w-[268px] transition-all duration-700 ease-out-expo sm:bottom-24 sm:right-6 lg:right-16 ${
          published ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-95 opacity-0"
        }`}
      >
        <div className="glass flex items-start gap-3 rounded-[22px] p-3.5 shadow-float ring-1 ring-black/[0.05]">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#30d158] to-[#00c7be] text-white">
            <IconMessage size={19} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2 text-[13px] font-semibold text-ink">
              Ново запитване <span className="text-[11px] font-medium text-subtle">сега</span>
            </div>
            <div className="truncate text-[13px] text-ink-2">{message}</div>
          </div>
        </div>
      </div>

      {/* Left bottom: organic reach */}
      <div className="absolute bottom-20 left-10 hidden lg:block">
        <div className="animate-float" style={{ animationDelay: "-3s" }}>
          <div className="glass flex items-center gap-3 rounded-full py-2 pl-2 pr-4 shadow-float ring-1 ring-black/[0.05]">
            <span className="relative grid h-9 w-9 place-items-center rounded-full bg-primary text-white">
              <span className="absolute inset-0 animate-pulse-ring rounded-full bg-primary" />
              <IconTarget size={17} className="relative" />
            </span>
            <span className="text-[13px] font-semibold text-ink">Reels стигат до нови хора</span>
          </div>
        </div>
      </div>
    </div>
  );
}
