"use client";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { IconArrowRight, IconCheck, IconGlobe, IconSparkles } from "@/components/icons";
import { sized } from "@/lib/sample-img";

/* ------------------------------------------------------------------ */
/* 01 · From an address to the first post, as a short story:            */
/* the address is typed, the site opens, AI picks up five things one    */
/* after another (each flies into the profile) and makes a post of them */
/* ------------------------------------------------------------------ */

const B = "https://tkrbqlpy6dasvct2.public.blob.vercel-storage.com";
const HERO = `${B}/reel/samples/reel-bakery2/scene-4-w7XYdXDGhC5eIee3F8atvxCEwyFyJk.jpg`;
const BREAD = `${B}/reel/samples/reel-bakery2/scene-0-i45A7KF30Lv2k3Kk3JzI0hosgpNxv6.jpg`;
const BAG = `${B}/reel/samples/reel-bakery/scene-2-XmcHwmafK56dHx6mYOQcDC6MKADElo.jpg`;
const POST = `${B}/samples/bakery-FiHpVCvsSOX3rB9rwYM49CjJOGJE4m.jpg`;

const ADDRESS = "zlatnapitka.bg";
const PALETTE = ["#de8b1f", "#17181c", "#fbf5ec"];

// What AI picks up, in this order. `tag` names it on the site, `label` is its row in the profile.
const PICKS = [
  { key: "logo", tag: "Лого", label: "Лого", say: "Взима логото ви" },
  { key: "colors", tag: "Цветове", label: "Цветове", say: "Взима цветовете на бранда" },
  { key: "product", tag: "Продукт и цена", label: "Продавате", say: "Вижда какво продавате и цената" },
  { key: "clients", tag: "Клиенти", label: "На кого", say: "Разбира на кого продавате" },
  { key: "tone", tag: "Тон", label: "Тон", say: "Хваща тона, с който говорите" },
] as const;
type Key = (typeof PICKS)[number]["key"];

// The story's phases and how long each one lasts (ms).
const TYPE = 0;
const OPEN = 1;
const PICK = 2; // … one for each of PICKS
const READY = PICK + PICKS.length;
const POSTED = READY + 1;
const LEAVE = POSTED + 1;
const LASTS = [1900, 1300, ...PICKS.map(() => 1550), 1000, 4600, 450];
const FLY_AT = 560;
const FLIGHT = 720;

type Box = { x: number; y: number; w: number; h: number };
const boxIn = (el: HTMLElement, root: HTMLElement): Box => {
  const a = el.getBoundingClientRect();
  const r = root.getBoundingClientRect();
  return { x: a.left - r.left, y: a.top - r.top, w: a.width, h: a.height };
};

/** Runs the phases while the picture is on screen; people who prefer no motion get the finished picture. */
function useStory(): [RefObject<HTMLDivElement | null>, number, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState(TYPE);
  const [run, setRun] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      setPhase(POSTED);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setRun(true);
      return;
    }
    const io = new IntersectionObserver((entries) => setRun(entries.some((e) => e.isIntersecting)), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!run) return;
    const id = window.setTimeout(() => setPhase((p) => (p + 1) % LASTS.length), LASTS[phase]);
    return () => window.clearTimeout(id);
  }, [run, phase]);
  return [ref, phase, still];
}

export function ScanStory() {
  const [root, phase, still] = useStory();
  const site = useRef<HTMLDivElement>(null);
  const sources = useRef<Partial<Record<Key, HTMLElement | null>>>({});
  const slots = useRef<Partial<Record<Key, HTMLElement | null>>>({});
  const [typed, setTyped] = useState(0);
  const [focus, setFocus] = useState<Box | null>(null);
  const [flight, setFlight] = useState<{ k: Key; from: Box; to: Box } | null>(null);
  const [landed, setLanded] = useState(0);

  const pick = phase >= PICK && phase < READY ? PICKS[phase - PICK] : null;
  const opened = phase >= OPEN && phase < LEAVE;
  const ready = phase >= READY && phase < LEAVE;
  const posted = phase === POSTED;
  const filled = still || ready ? PICKS.length : landed;

  // The address is typed letter by letter.
  useEffect(() => {
    if (phase !== TYPE) {
      setTyped(ADDRESS.length);
      return;
    }
    setTyped(0);
    setLanded(0);
    let n = 0;
    let id = 0;
    const wait = window.setTimeout(() => {
      id = window.setInterval(() => {
        n += 1;
        setTyped(n);
        if (n >= ADDRESS.length) window.clearInterval(id);
      }, 80);
    }, 350);
    return () => {
      window.clearTimeout(wait);
      window.clearInterval(id);
    };
  }, [phase]);

  // The light moves to what AI looks at; a moment later that thing flies into its row.
  useEffect(() => {
    if (!pick) {
      setFocus(null);
      setFlight(null);
      return;
    }
    const src = sources.current[pick.key];
    if (src && site.current) setFocus(boxIn(src, site.current));
    const at = PICKS.indexOf(pick) + 1;
    const go = window.setTimeout(() => {
      const from = sources.current[pick.key];
      const to = slots.current[pick.key];
      if (from && to && root.current) setFlight({ k: pick.key, from: boxIn(from, root.current), to: boxIn(to, root.current) });
    }, FLY_AT);
    const land = window.setTimeout(() => {
      setLanded(at);
      setFlight(null);
    }, FLY_AT + FLIGHT);
    return () => {
      window.clearTimeout(go);
      window.clearTimeout(land);
    };
  }, [pick, root]);

  const say = phase === TYPE ? "Пишете само адреса на сайта си" : phase === OPEN ? "AI отваря сайта и го прочита" : pick ? pick.say : phase === READY ? "Профилът ви е готов" : "И прави от него първия ви пост";

  return (
    <div ref={root} className={`relative mx-auto max-w-5xl transition-opacity duration-[400ms] ${phase === LEAVE ? "opacity-0" : "opacity-100"}`}>
      {/* what is happening now, in one line */}
      <div className="flex justify-center bg-white pb-5 sm:pb-7" aria-hidden="true">
        <span key={say} className="inline-flex animate-pop-in items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13.5px] font-medium text-white shadow-pop sm:text-[15px]">
          {ready ? <IconCheck size={16} strokeWidth={3} className="text-primary" /> : <IconSparkles size={16} className="text-primary" />}
          {say}
        </span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-4 md:grid-cols-[1.32fr_1fr] md:gap-7">
        {/* ---------------- the site ---------------- */}
        <div className="overflow-hidden rounded-[22px] bg-white shadow-float ring-1 ring-black/[0.06]">
          <div className="relative flex items-center gap-3 border-b border-line px-3.5 py-2.5 sm:px-4">
            <span className="hidden gap-1.5 sm:flex">
              {[0, 1, 2].map((i) => (
                <i key={i} className="h-2.5 w-2.5 rounded-full bg-black/[0.12]" />
              ))}
            </span>
            <span className={`flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full pl-3.5 pr-1 text-[14px] font-medium transition-colors duration-500 ${phase === TYPE ? "bg-white text-ink ring-2 ring-primary" : "bg-canvas text-ink-2 ring-1 ring-transparent"}`}>
              <IconGlobe size={15} className="shrink-0 text-subtle" />
              <span className="truncate">
                {ADDRESS.slice(0, typed)}
                {phase === TYPE && <i className="ml-px inline-block h-[15px] w-[2px] translate-y-[2.5px] animate-blink rounded-full bg-primary" />}
              </span>
              <span className={`ml-auto grid h-7 w-7 shrink-0 place-items-center rounded-full transition-all duration-300 ${typed >= ADDRESS.length ? "bg-primary text-on-primary" : "bg-canvas text-subtle"} ${phase === OPEN ? "scale-90" : ""}`}>
                <IconArrowRight size={14} strokeWidth={2.4} />
              </span>
            </span>
            {/* the page loads */}
            <span className="absolute inset-x-0 bottom-[-1px] h-[2px] overflow-hidden">
              <i className="block h-full origin-left bg-primary" style={{ transform: `scaleX(${opened ? 1 : 0})`, opacity: phase === OPEN ? 1 : 0, transition: phase === OPEN ? "transform 700ms cubic-bezier(.3,.7,.2,1)" : "opacity 400ms" }} />
            </span>
          </div>

          <div ref={site} className="relative h-[318px] overflow-hidden bg-[#fbf5ec] sm:h-[392px]" aria-hidden="true">
            <div className={`absolute inset-0 grid place-items-center bg-canvas transition-opacity duration-500 ${opened ? "opacity-0" : "opacity-100"}`}>
              <IconGlobe size={44} className="text-black/10" />
            </div>
            <Site opened={opened} sources={sources.current} />

            {/* the light: everything but what AI looks at steps back */}
            <div
              className="pointer-events-none absolute left-0 top-0 rounded-[12px]"
              style={{
                width: (focus?.w ?? 60) + 14,
                height: (focus?.h ?? 40) + 12,
                transform: `translate(${(focus?.x ?? 0) - 7}px, ${(focus?.y ?? 0) - 6}px)`,
                opacity: focus ? 1 : 0,
                boxShadow: "0 0 0 2.5px #fe5f04, 0 0 0 900px rgb(255 255 255 / 0.66)",
                transition: "transform 480ms cubic-bezier(.3,.9,.25,1), width 480ms cubic-bezier(.3,.9,.25,1), height 480ms cubic-bezier(.3,.9,.25,1), opacity 260ms",
              }}
            >
              {pick && (
                <span
                  key={pick.key}
                  className={`absolute left-[-2.5px] animate-pop-in whitespace-nowrap rounded-lg bg-primary px-2 py-1 text-[11.5px] font-semibold leading-none text-on-primary ${focus && focus.y < 40 ? "top-[calc(100%+8px)]" : "bottom-[calc(100%+8px)]"}`}
                >
                  {pick.tag}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ---------------- the profile, then the post ---------------- */}
        <div className="relative">
          <div
            className="rounded-[24px] bg-white p-4 shadow-float ring-1 ring-black/[0.06] transition-[transform,opacity] duration-700 ease-out-expo sm:p-5"
            style={{ transform: posted ? "translate(-7%, -3%) scale(0.9) rotate(-2.5deg)" : "none", opacity: posted ? 0.75 : 1 }}
          >
            <div className="mb-1.5 flex items-center justify-between gap-3 sm:mb-3">
              <div className="text-[15px] font-semibold tracking-tight text-ink sm:text-[17px]">Профил на бизнеса</div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums transition-colors duration-500 ${filled === PICKS.length ? "bg-primary text-on-primary" : "bg-canvas text-muted"}`}>
                {filled === PICKS.length ? (
                  <>
                    <IconCheck size={12} strokeWidth={3} /> Готов
                  </>
                ) : (
                  `${filled} от ${PICKS.length}`
                )}
              </span>
            </div>
            <ul className="divide-y divide-line">
              {PICKS.map((p, i) => (
                <li key={p.key} className="flex h-[46px] items-center gap-3 sm:h-[56px]">
                  <span className="w-[82px] shrink-0 text-[13px] text-muted sm:w-[92px]">{p.label}</span>
                  <span
                    ref={(el) => {
                      slots.current[p.key] = el;
                    }}
                    className="relative flex h-9 min-w-0 flex-1 items-center"
                  >
                    {i < filled ? (
                      <span className="flex min-w-0 animate-settle items-center gap-2.5">
                        <Value k={p.key} />
                      </span>
                    ) : (
                      <i className={`h-2.5 rounded-full transition-colors duration-300 ${pick?.key === p.key ? "bg-primary/25" : "bg-canvas"}`} style={{ width: ["62%", "44%", "88%", "70%", "56%"][i] }} />
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="absolute bottom-[-10px] right-0 w-[212px] sm:right-2 sm:w-[256px] md:bottom-[-26px] md:right-[-14px]"
            style={{
              transform: posted ? "none" : "translate(-22%, 12%) scale(0.55) rotate(-9deg)",
              opacity: posted ? 1 : 0,
              transition: posted ? "transform 800ms cubic-bezier(.34,1.4,.5,1) 160ms, opacity 260ms 160ms" : "none",
            }}
          >
            <span className="absolute -top-3.5 left-4 z-10 rounded-full bg-primary px-3 py-1.5 text-[12.5px] font-semibold leading-none text-on-primary shadow-pop">Първият ви пост</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sized(POST, 640)} alt="Готов пост на пекарна Златна питка: свежа закуска за офиса" loading="lazy" decoding="async" className="aspect-[4/5] w-full rounded-[22px] object-cover shadow-float ring-4 ring-white" />
          </div>
        </div>
      </div>

      {flight && <Flight key={flight.k} {...flight} />}
    </div>
  );
}

/** The bakery's own site: a real page, so it is clear where each thing comes from. */
function Site({ opened, sources }: { opened: boolean; sources: Partial<Record<Key, HTMLElement | null>> }) {
  const part = (i: number) => ({
    opacity: opened ? 1 : 0,
    transform: opened ? "none" : "translateY(14px)",
    transition: opened ? `opacity 420ms ${260 + i * 90}ms, transform 620ms cubic-bezier(.2,.8,.2,1) ${260 + i * 90}ms` : "opacity 200ms",
  });
  const take = (key: Key) => (el: HTMLElement | null) => {
    sources[key] = el;
  };
  return (
    <div className="absolute inset-0 flex flex-col text-[#17181c]">
      <div className="flex items-center justify-between px-4 pb-2 pt-3.5 sm:px-6 sm:pt-5" style={part(0)}>
        <span ref={take("logo")} className="whitespace-nowrap text-[17px] font-extrabold leading-none tracking-[-0.03em] sm:text-[21px]">
          Златна питка
        </span>
        <span className="flex items-center gap-4 text-[11.5px] font-medium text-[#17181c]/60">
          <span className="hidden lg:inline">Хляб</span>
          <span className="hidden lg:inline">За офиса</span>
          <span className="hidden lg:inline">Контакти</span>
          <span ref={take("colors")} className="rounded-full bg-[#de8b1f] px-3 py-1.5 text-[11.5px] font-semibold leading-none text-white sm:text-[12.5px]">
            Поръчай
          </span>
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.15fr_1fr] gap-3 px-4 pt-1.5 sm:gap-5 sm:px-6 sm:pt-3">
        <div className="flex flex-col justify-center" style={part(1)}>
          <span ref={take("tone")} className="self-start whitespace-nowrap text-[19px] font-extrabold leading-[1.06] tracking-[-0.035em] min-[380px]:text-[21px] sm:text-[31px] md:text-[25px] lg:text-[31px]">
            Топъл хляб,
            <br />
            като у дома.
          </span>
          <span ref={take("clients")} className="mt-3 self-start whitespace-nowrap text-[11px] font-medium leading-snug text-[#17181c]/70 min-[380px]:text-[12px] sm:mt-4 sm:text-[14px] md:text-[12.5px] lg:text-[14px]">
            Носим закуска до офиса
            <br />
            всяка сутрин до 9:00
          </span>
        </div>
        <div className="min-h-0 overflow-hidden rounded-[16px]" style={part(2)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sized(HERO, 640)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-[50%_72%]" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 px-4 pb-4 pt-3 sm:gap-4 sm:px-6 sm:pb-6 sm:pt-4" style={part(3)}>
        <span ref={take("product")} className="relative flex items-center gap-2.5 rounded-[14px] bg-white p-1.5 shadow-[0_1px_3px_rgb(0_0_0/0.08)] sm:gap-3 sm:p-2">
          <Shot src={BAG} pos="50% 42%" />
          <Offer name="Закуска за офиса" price="18,90 €" />
          <span className="absolute -right-1 -top-2 rounded-full bg-[#de8b1f] px-1.5 py-1 text-[10.5px] font-bold leading-none text-white">−20%</span>
        </span>
        <span className="flex items-center gap-2.5 rounded-[14px] bg-white p-1.5 shadow-[0_1px_3px_rgb(0_0_0/0.08)] sm:gap-3 sm:p-2">
          <Shot src={BREAD} pos="50% 66%" />
          <Offer name="Селски хляб с квас" price="4,20 €" />
        </span>
      </div>
    </div>
  );
}

function Shot({ src, pos, className = "h-11 w-11 sm:h-14 sm:w-14" }: { src: string; pos: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={sized(src, 256)} alt="" loading="lazy" decoding="async" className={`shrink-0 rounded-[10px] object-cover ${className}`} style={{ objectPosition: pos }} />;
}

function Offer({ name, price }: { name: string; price: string }) {
  return (
    <span className="min-w-0 leading-tight">
      <span className="block text-[11.5px] font-semibold sm:text-[13px]">{name}</span>
      <span className="mt-0.5 block text-[12px] font-bold text-[#a8620a] sm:text-[13.5px]">{price}</span>
    </span>
  );
}

/** What a row of the profile holds once AI has found it. */
function Value({ k }: { k: Key }) {
  if (k === "logo") return <span className="text-[18px] font-extrabold leading-none tracking-[-0.03em] text-[#17181c] sm:text-[20px]">Златна питка</span>;
  if (k === "colors")
    return (
      <span className="flex gap-1.5">
        {PALETTE.map((c) => (
          <i key={c} className="h-7 w-7 rounded-full ring-1 ring-black/10 sm:h-8 sm:w-8" style={{ background: c }} />
        ))}
      </span>
    );
  if (k === "product")
    return (
      <>
        <Shot src={BAG} pos="50% 42%" className="h-9 w-9 sm:h-10 sm:w-10" />
        <span className="min-w-0 truncate text-[13.5px] font-semibold text-ink sm:text-[14.5px]">
          Закуска за офиса, <span className="whitespace-nowrap">18,90 €</span>
        </span>
      </>
    );
  return <span className="truncate text-[13.5px] font-semibold text-ink sm:text-[14.5px]">{k === "clients" ? "Хора в офиси" : "Топъл и домашен"}</span>;
}

/** The thing AI picked up, on its way from the site to the profile, along a small arc. */
function Flight({ k, from, to }: { k: Key; from: Box; to: Box }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const n = el.current;
    if (!n?.animate) return;
    const w = n.offsetWidth;
    const h = n.offsetHeight;
    // Never past the edges on a narrow phone.
    const room = (n.offsetParent as HTMLElement | null)?.offsetWidth ?? 0;
    const x0 = Math.max(0, Math.min(room - w, from.x + from.w / 2 - w / 2));
    const y0 = from.y + from.h / 2 - h / 2;
    // It lands where the row's value begins.
    const x1 = Math.min(to.x - 12, Math.max(0, room - w));
    const y1 = to.y + to.h / 2 - h / 2;
    const lift = Math.min(70, 24 + Math.abs(x1 - x0) * 0.12);
    const a = n.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(0.9)`, opacity: 0, easing: "cubic-bezier(.2,.8,.3,1)" },
        { transform: `translate(${x0}px, ${y0 - 10}px) scale(1.08)`, opacity: 1, offset: 0.24, easing: "cubic-bezier(.45,0,.7,.6)" },
        { transform: `translate(${(x0 + x1) / 2}px, ${(y0 + y1) / 2 - lift}px) scale(1.05)`, opacity: 1, offset: 0.62, easing: "cubic-bezier(.3,.4,.3,1)" },
        { transform: `translate(${x1}px, ${y1}px) scale(1)`, opacity: 1 },
      ],
      { duration: FLIGHT, fill: "both" },
    );
    return () => a.cancel();
  }, [from, to]);
  return (
    <div ref={el} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-20 flex w-max items-center gap-2.5 rounded-[14px] bg-white px-3 py-2 opacity-0 shadow-float ring-2 ring-primary">
      <Value k={k} />
    </div>
  );
}
