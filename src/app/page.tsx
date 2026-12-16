import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getUser } from "@/lib/auth";
import { Brand } from "@/components/brand";
import { HeroVisual } from "@/components/landing/hero-visual";
import { SiteHeader } from "@/components/landing/site-header";
import { Reveal } from "@/components/motion";
import {
  IconArrowRight,
  IconBroadcast,
  IconCalendar,
  IconChart,
  IconChevron,
  IconGlobe,
  IconHeart,
  IconMail,
  IconMegaphone,
  IconMessage,
  IconPage,
  IconReel,
  IconSparkles,
  IconTarget,
  IconUpload,
  IconUsers,
  IconVideo,
} from "@/components/icons";

const CHANNELS = [
  ["Facebook страница", IconPage],
  ["Instagram Reels", IconReel],
  ["Facebook Reels", IconReel],
  ["YouTube Shorts", IconVideo],
  ["Telegram", IconBroadcast],
  ["Форуми", IconUsers],
  ["Имейл бюлетин", IconMail],
  ["Автоматични реклами", IconMegaphone],
] as const;

const STEPS = [
  {
    n: "01",
    title: "Въведете сайта си",
    text: "AI проучва бизнеса: кои са клиентите ви, какво ги боли, защо не купуват и какво е актуално в нишата днес.",
    icon: IconGlobe,
  },
  {
    n: "02",
    title: "Качете видеата",
    text: "Пуснете цяла папка. За всяко видео задавате колко пъти на ден да излиза, а AI пише текста към него.",
    icon: IconUpload,
  },
  {
    n: "03",
    title: "Гледайте как расте",
    text: "Постовете излизат сами във Facebook и Instagram, а Reels стигат до хора, които още не ви следват.",
    icon: IconChart,
  },
];

const FUNNEL = [
  ["Видео", IconVideo],
  ["Reel във Facebook и Instagram", IconReel],
  ["Нови хора го виждат", IconTarget],
  ["Последват ви", IconHeart],
  ["Пишат ви", IconMessage],
] as const;

export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  return (
    <div className="overflow-x-clip bg-white">
      <SiteHeader />

      {/* ---------------- HERO ---------------- */}
      <section className="relative pt-28 sm:pt-36">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[900px] overflow-hidden">
          <div className="absolute -left-[10%] top-[-12%] h-[620px] w-[620px] animate-drift-a rounded-full bg-[#c9f5d6] opacity-70 blur-[110px]" />
          <div className="absolute right-[-8%] top-[-6%] h-[560px] w-[560px] animate-drift-b rounded-full bg-[#cfe2ff] opacity-80 blur-[110px]" />
          <div className="absolute left-[35%] top-[28%] h-[480px] w-[480px] animate-drift-c rounded-full bg-[#ffe1ea] opacity-60 blur-[120px]" />
          <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-b from-transparent to-white" />
        </div>

        <div className="relative mx-auto max-w-5xl px-5 text-center">
          <div className="animate-fade-up">
            <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-ink-2 shadow-card ring-1 ring-black/[0.05]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-green opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-green" />
              </span>
              AI маркетинг на автопилот
            </span>
          </div>
          <h1
            className="mt-7 animate-fade-up text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] text-ink sm:text-[64px] lg:text-[76px]"
            style={{ animationDelay: "90ms" }}
          >
            Постовете излизат сами.
            <br />
            <span className="gradient-text">Клиентите идват сами.</span>
          </h1>
          <p
            className="mx-auto mt-7 max-w-2xl animate-fade-up text-[18px] leading-relaxed text-muted sm:text-[21px]"
            style={{ animationDelay: "180ms" }}
          >
            Качвате видеата веднъж. Neo пише текстовете с AI, публикува ги във Facebook и Instagram по график и ги показва на хора, които още не ви следват.
          </p>
          <div className="mt-9 flex animate-fade-up flex-wrap items-center justify-center gap-3" style={{ animationDelay: "270ms" }}>
            <Link
              href="/register"
              className="press inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-[17px] font-medium text-white shadow-[0_10px_30px_-10px_rgb(0_113_227/0.8)] hover:bg-primary-hover"
            >
              Започни сега
            </Link>
            <a href="#how" className="press group inline-flex items-center gap-1 rounded-full px-5 py-3.5 text-[17px] font-medium text-primary hover:bg-primary/[0.06]">
              Виж как работи <IconChevron size={17} className="transition-transform duration-300 group-hover:translate-x-0.5" />
            </a>
          </div>
        </div>

        <div className="relative mt-14 animate-fade-up px-5 sm:mt-16" style={{ animationDelay: "380ms" }}>
          <HeroVisual />
        </div>
      </section>

      {/* ---------------- CHANNEL MARQUEE ---------------- */}
      <section className="relative border-y border-line bg-canvas/60 py-6">
        <div className="mask-fade-x overflow-hidden">
          <div className="flex w-max animate-marquee gap-3">
            {[...CHANNELS, ...CHANNELS].map(([label, Icon], i) => (
              <span
                key={i}
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-[14px] font-medium text-ink-2 shadow-card ring-1 ring-black/[0.04]"
              >
                <Icon size={16} className="text-primary" /> {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-28 sm:py-36">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-[15px] font-semibold text-primary">Как работи</p>
          <h2 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[52px]">
            Три стъпки.
            <br />
            <span className="text-subtle">После всичко става само.</span>
          </h2>
        </Reveal>
        <div className="mt-16 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 120}>
              <div className="lift group relative h-full overflow-hidden rounded-[28px] bg-canvas p-8">
                <div className="flex items-center justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-primary shadow-card">
                    <s.icon size={22} />
                  </span>
                  <span className="text-[44px] font-semibold tracking-[-0.05em] text-black/[0.07] transition-colors duration-500 group-hover:text-primary/20">{s.n}</span>
                </div>
                <h3 className="mt-8 text-[22px] font-semibold tracking-[-0.02em] text-ink">{s.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- FEATURES (BENTO) ---------------- */}
      <section id="features" className="scroll-mt-20 bg-canvas py-28 sm:py-36">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal className="max-w-3xl">
            <p className="text-[15px] font-semibold text-primary">Възможности</p>
            <h2 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[52px]">
              Цял маркетинг отдел.
              <br />
              <span className="text-subtle">В едно табло.</span>
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-5 lg:grid-cols-6">
            {/* Big: FB + IG on autopilot */}
            <Reveal className="lg:col-span-4">
              <Tile
                icon={<IconReel size={22} />}
                title="Facebook и Instagram на автопилот"
                text="Видеата излизат като Reels във Facebook страницата и в Instagram, точно в часа, който сте задали. Без телефон, без ръчно качване."
              >
                <PublishLanes />
              </Tile>
            </Reveal>
            <Reveal className="lg:col-span-2" delay={100}>
              <Tile
                icon={<IconSparkles size={22} />}
                title="AI анализ на сайта"
                text="Разбира клиентите ви, болките им и какво е актуално в нишата днес."
              >
                <div className="mt-6 flex flex-wrap gap-2">
                  {["Клиенти", "Проблеми", "Възражения", "Трендове", "Ключови думи", "Идеи"].map((c, i) => (
                    <span
                      key={c}
                      className="animate-pop-in rounded-full bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink-2"
                      style={{ animationDelay: `${300 + i * 90}ms` }}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </Tile>
            </Reveal>

            <Reveal className="lg:col-span-2">
              <Tile icon={<IconCalendar size={22} />} title="Автоматичен график" text="За всяко видео: колко пъти на ден или през колко часа, и в какви часове.">
                <ScheduleClock />
              </Tile>
            </Reveal>
            <Reveal className="lg:col-span-2" delay={100}>
              <Tile
                icon={<IconMegaphone size={22} />}
                title="Автоматично промотиране"
                text="Всяко ново видео може да тръгне като реклама към вашата ниша: държава, възраст и интереси от AI анализа."
              >
                <ReachRings />
              </Tile>
            </Reveal>
            <Reveal className="lg:col-span-2" delay={200}>
              <Tile icon={<IconMessage size={22} />} title="Готови постове" text="AI пише текстовете и надписите към видеата, според анализа и трендовете.">
                <div className="mt-6 space-y-2">
                  {[92, 78, 64].map((w, i) => (
                    <div key={w} className="h-2.5 overflow-hidden rounded-full bg-canvas">
                      <div className="h-full origin-left animate-fade-up rounded-full bg-gradient-to-r from-[#30d158] via-[#00c7be] to-[#0a84ff]" style={{ width: `${w}%`, animationDelay: `${400 + i * 160}ms` }} />
                    </div>
                  ))}
                </div>
              </Tile>
            </Reveal>

            <Reveal className="lg:col-span-2">
              <Tile small icon={<IconUsers size={20} />} title="Форуми и общности" text="AI намира къде клиентите ви обсъждат темите от нишата." />
            </Reveal>
            <Reveal className="lg:col-span-2" delay={100}>
              <Tile small icon={<IconMail size={20} />} title="Имейл бюлетин" text="Всяка седмица AI пише имейл с новите видеа и го праща през вашия Gmail." />
            </Reveal>
            <Reveal className="lg:col-span-2" delay={200}>
              <Tile small icon={<IconChart size={20} />} title="Статистика" text="Гледания, харесвания и коментари за всяко видео и всеки канал." />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------------- GROWTH FLOW ---------------- */}
      <section id="growth" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-28 sm:py-36">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 className="text-[36px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[56px]">
            Повече последователи.
            <br />
            <span className="gradient-text">Повече клиенти.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-[18px] leading-relaxed text-muted">
            Reels се показват и на хора, които още не ви познават. Всеки пост завършва с покана, а новите хора стигат до вас сами.
          </p>
        </Reveal>

        <Reveal className="mt-16" delay={120}>
          <div className="relative">
            <div className="absolute left-[10%] right-[10%] top-8 hidden h-[2px] overflow-hidden rounded-full bg-line md:block">
              <span className="absolute inset-y-0 left-0 w-24 animate-slide-track rounded-full bg-gradient-to-r from-transparent via-primary to-transparent [--track:900%]" />
            </div>
            <ol className="relative grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-5">
              {FUNNEL.map(([label, Icon], i) => (
                <li key={label} className="flex flex-col items-center text-center">
                  <span
                    className="grid h-16 w-16 animate-pop-in place-items-center rounded-[22px] bg-white text-primary shadow-float ring-1 ring-black/[0.05]"
                    style={{ animationDelay: `${i * 140}ms` }}
                  >
                    <Icon size={26} />
                  </span>
                  <span className="mt-4 max-w-[10rem] text-[15px] font-semibold leading-snug text-ink">{label}</span>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="px-5 pb-24">
        <Reveal>
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-canvas px-6 py-20 text-center sm:py-28">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute -left-20 top-0 h-80 w-80 animate-drift-a rounded-full bg-[#c9f5d6] opacity-80 blur-[90px]" />
              <div className="absolute -right-10 bottom-0 h-80 w-80 animate-drift-b rounded-full bg-[#cfe2ff] opacity-90 blur-[90px]" />
            </div>
            <div className="relative">
              <h2 className="mx-auto max-w-3xl text-[34px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[52px]">
                Пуснете маркетинга
                <br />
                на автопилот още днес.
              </h2>
              <p className="mx-auto mt-5 max-w-lg text-[18px] text-muted">Въведете сайта си. Първият анализ е готов за няколко минути.</p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <Link
                  href="/register"
                  className="press group inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 text-[17px] font-medium text-white shadow-[0_14px_34px_-12px_rgb(0_0_0/0.5)] hover:bg-black"
                >
                  Създай акаунт <IconArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
                <Link href="/login" className="press inline-flex items-center rounded-full bg-white px-7 py-3.5 text-[17px] font-medium text-ink ring-1 ring-line-strong hover:bg-white/70">
                  Вход
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-muted">
          <Brand />
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-ink">Поверителност</Link>
            <Link href="/terms" className="hover:text-ink">Условия</Link>
            <Link href="/login" className="hover:text-ink">Вход</Link>
          </div>
          <span>© {new Date().getFullYear()} Neo Organic Marketing</span>
        </div>
      </footer>
    </div>
  );
}

function Tile({ icon, title, text, children, small = false }: { icon: ReactNode; title: string; text: string; children?: ReactNode; small?: boolean }) {
  return (
    <div className={`lift relative h-full overflow-hidden rounded-[28px] bg-white shadow-card ring-1 ring-black/[0.04] ${small ? "p-7" : "p-8"}`}>
      <span className={`grid place-items-center rounded-2xl bg-canvas text-primary ${small ? "h-11 w-11" : "h-12 w-12"}`}>{icon}</span>
      <h3 className={`mt-6 font-semibold tracking-[-0.02em] text-ink ${small ? "text-[19px]" : "text-[24px]"}`}>{title}</h3>
      <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-muted">{text}</p>
      {children}
    </div>
  );
}

function PublishLanes() {
  const lanes = [
    { label: "Facebook страница", icon: IconPage, delay: "0s", color: "#0a84ff" },
    { label: "Instagram Reels", icon: IconReel, delay: "-1.6s", color: "#ff375f" },
    { label: "Facebook Reels", icon: IconReel, delay: "-3.2s", color: "#00c7be" },
  ];
  return (
    <div className="mt-8 space-y-3">
      {lanes.map((l) => (
        <div key={l.label} className="flex items-center gap-3">
          <span className="flex w-44 shrink-0 items-center gap-2 text-[13px] font-semibold text-ink-2">
            <l.icon size={16} style={{ color: l.color }} /> {l.label}
          </span>
          <div className="@container relative h-11 flex-1 overflow-hidden rounded-full bg-canvas">
            <span
              className="absolute left-1 top-1 h-9 w-24 animate-slide-track rounded-full shadow-pop [--track:calc(100cqw_-_7rem)]"
              style={{ animationDelay: l.delay, background: `linear-gradient(120deg, #ffffff, ${l.color}22)` }}
            >
              <span className="flex h-full items-center justify-center gap-1.5 text-[11px] font-semibold text-ink-2">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: l.color }} /> пост
              </span>
            </span>
            <span className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-success text-white">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.2 4.2L19 7" />
              </svg>
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ScheduleClock() {
  const slots = ["09:00", "13:00", "18:30", "21:00"];
  return (
    <div className="mt-6 grid grid-cols-4 gap-2">
      {slots.map((s, i) => (
        <div key={s} className="animate-pop-in rounded-2xl bg-canvas py-3 text-center" style={{ animationDelay: `${300 + i * 120}ms` }}>
          <div className="text-[15px] font-semibold tabular-nums text-ink">{s}</div>
          <div className="mx-auto mt-2 h-1.5 w-1.5 animate-blink rounded-full bg-primary" style={{ animationDelay: `${i * 0.4}s` }} />
        </div>
      ))}
    </div>
  );
}

function ReachRings() {
  return (
    <div className="relative mt-6 grid h-32 place-items-center">
      {[0, 0.8, 1.6].map((d) => (
        <span key={d} className="absolute h-16 w-16 animate-pulse-ring rounded-full border-2 border-primary/50" style={{ animationDelay: `${d}s` }} />
      ))}
      <span className="relative grid h-14 w-14 place-items-center rounded-full bg-primary text-white shadow-[0_10px_30px_-8px_rgb(0_113_227/0.7)]">
        <IconTarget size={24} />
      </span>
    </div>
  );
}
