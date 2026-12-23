import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getUser } from "@/lib/auth";
import { Brand, BrandMark } from "@/components/brand";
import { ReelsShowcase } from "@/components/landing/showcase";
import { FeedMarquee, HeroHeadline } from "@/components/landing/feed";
import { ApproveStack } from "@/components/landing/approve-stack";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteInput } from "@/components/landing/site-input";
import { TRIAL_DAYS } from "@/lib/trial";
import { euro, PLANS } from "@/lib/plans";
import { PlanCards } from "@/components/billing/plan-cards";
import { StickyTrial } from "@/components/landing/sticky-trial";
import { AutopilotVisual, PlanVisual, ResultsVisual } from "@/components/landing/step-visuals";
import { ScanStory } from "@/components/landing/scan-story";
import { Reveal, ScrollRail } from "@/components/motion";
import { IconBroadcast, IconCalendar, IconCheck, IconChevron, IconPage, IconReel, IconSparkles } from "@/components/icons";
import { NetworkLogo } from "@/components/network-logo";


const STEPS = [
  {
    n: "01",
    title: "Въведете сайта си.",
    text: "AI чете сайта и научава какво продавате, на кого и на каква цена. Взима логото и цветовете на бранда ви.",
    visual: <ScanStory />,
  },
  {
    n: "02",
    id: "plan",
    title: "Получавате план за месеца.",
    text: "AI пише всеки пост и рисува визията му с вашето лого, а между тях слага Reels с глас и субтитри.",
    visual: <PlanVisual />,
  },
  {
    n: "03",
    id: "approve",
    title: "Одобрявате с едно докосване.",
    text: "Всеки пост: одобрявате или махате. Или одобрявате целия месец наведнъж. Пробвайте: плъзнете поста надясно.",
    visual: <ApproveStack />,
  },
  {
    n: "04",
    title: "Публикува се само.",
    text: "Автопилотът качва всеки пост и Reel във Facebook и Instagram в точния час. Вие не правите нищо.",
    visual: <AutopilotVisual />,
  },
  {
    n: "05",
    title: "Идват последователи и клиенти.",
    text: "Reels стигат до хора, които още не ви следват, а всеки пост ги кани да ви пишат.",
    visual: <ResultsVisual />,
  },
];

const NETWORKS = [
  { kind: "facebook_page", name: "Facebook страница", note: "Постове и Reels" },
  { kind: "instagram", name: "Instagram", note: "Постове и Reels" },
  { kind: "youtube", name: "YouTube", note: "Видеата като Shorts" },
];

const FAQ = [
  {
    q: "Трябва ли да разбирам от маркетинг?",
    a: "Не. AI научава бизнеса от сайта ви, пише постовете, рисува визиите и прави видеата. Вие само одобрявате плана.",
  },
  {
    q: "Слага ли се моето лого на визиите?",
    a: "Да. AI намира логото на сайта ви и го поставя на всяка визия и в края на всеки Reel. Можете да качите и свое.",
  },
  {
    q: "В кои мрежи се публикува?",
    a: "Facebook страница и Instagram бизнес профил (постове и Reels). По желание видеата излизат и като YouTube Shorts.",
  },
  {
    q: "Мога ли да променя пост, преди да излезе?",
    a: "Да. Текстът и часът се редактират, а визията се прерисува с един клик, ако искате нещо друго.",
  },
  {
    q: "Колко често се публикува?",
    a: "Вие избирате колко поста на седмица, в колко часа и колко от тях да са видеа. AI нарежда целия месец в календар.",
  },
  {
    q: "Какво става след първия месец?",
    a: "AI прави следващия план сам. Ако включите пълния автопилот, публикациите излизат и без одобрение.",
  },
  {
    q: "Публикува ли се във Facebook групи?",
    a: "Facebook не позволява на програми да публикуват в групи. Затова постовете канят хората във вашата група с линк към нея.",
  },
  {
    q: "Има ли безплатен период?",
    a: `Да, ${TRIAL_DAYS} дни безплатно и без карта. Пробвате всичко: AI профила, плана за месеца, визиите, видеата и публикуването. Без карта няма как да ви таксуваме: ако не изберете план, публикуването спира, а всичко ви остава запазено.`,
  },
  {
    q: "Колко струва след това?",
    a: `„${PLANS.basic.name}“ е ${euro(PLANS.basic.cents)} на месец за до 4 публикации на седмица. „${PLANS.daily.name}“ е ${euro(PLANS.daily.cents)} на месец за публикация всеки ден. Плаща се за всеки бизнес отделно и се отказвате по всяко време.`,
  },
  {
    q: "Колко време отнема да започна?",
    a: "Няколко минути: въвеждате сайта, AI научава бизнеса и подготвя плана, а вие свързвате Facebook и Instagram и го одобрявате.",
  },
];

export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  return (
    <div className="overflow-x-clip bg-white">
      <SiteHeader />

      {/* ================= HERO ================= */}
      <section className="relative pt-28 sm:pt-36">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[980px] overflow-hidden">
          {/* Soft colour glows drawn as gradients: a blur filter this size is too heavy for phones. */}
          <div className="absolute -left-[22%] top-[-26%] h-[860px] w-[860px] bg-[radial-gradient(closest-side,#ffdcc6,transparent)] opacity-80 sm:animate-drift-a" />
          <div className="absolute right-[-20%] top-[-20%] h-[800px] w-[800px] bg-[radial-gradient(closest-side,#ececea,transparent)] opacity-90 sm:animate-drift-b" />
          <div className="absolute left-[25%] top-[18%] h-[720px] w-[720px] bg-[radial-gradient(closest-side,#fff0e6,transparent)] opacity-70 sm:animate-drift-c" />
          <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-b from-transparent to-white" />
        </div>

        <div className="relative mx-auto max-w-5xl px-5 text-center">
          <div className="animate-fade-up">
            <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-ink-2 shadow-card ring-1 ring-black/[0.05]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
              </span>
              AI план за месеца<span className="hidden sm:inline"> · визии и видеа · Facebook и Instagram</span><span className="sm:hidden"> · визии и видеа</span>
            </span>
          </div>
          <h1
            className="mt-7 animate-fade-up text-[38px] font-semibold leading-[1.06] tracking-[-0.045em] text-ink sm:text-[58px] lg:text-[70px]"
            style={{ animationDelay: "90ms" }}
          >
            <HeroHeadline />
            <br />
            <span className="gradient-text">Публикуват се сами.</span>
          </h1>
          <p
            className="mx-auto mt-7 max-w-2xl animate-fade-up text-[18px] leading-relaxed text-muted sm:text-[21px]"
            style={{ animationDelay: "180ms" }}
          >
            Визии и видеа по сайта ви, с вашето лого и вашия тон. План за месеца, който се публикува сам във Facebook и Instagram.
          </p>
          <div id="hero-cta" className="mt-9 animate-fade-up" style={{ animationDelay: "270ms" }}>
            <SiteInput />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-muted">
              <span className="flex items-center gap-1.5"><NetworkLogo kind="facebook_page" size={18} /> Facebook</span>
              <span className="flex items-center gap-1.5"><NetworkLogo kind="instagram" size={18} /> Instagram</span>
              <span className="flex items-center gap-1.5"><NetworkLogo kind="youtube" size={18} /> YouTube</span>
              <Link href="/login" className="font-medium text-primary-ink hover:underline">Вече имате акаунт? Вход</Link>
            </div>
          </div>
        </div>

        {/* What the platform makes, the way it looks in the feed */}
        <div className="relative mt-12 animate-fade-up sm:mt-16" style={{ animationDelay: "380ms" }}>
          <FeedMarquee />
          <p className="mt-1 text-center text-[12px] text-subtle">Примерни бизнеси и техните постове, направени от платформата. Вашите са с вашето лого, цветове и продукти.</p>
        </div>
      </section>

      {/* ================= REELS ================= */}
      <section className="relative overflow-hidden bg-[#121312] py-24 text-white sm:py-32">
        <div className="pointer-events-none absolute left-1/2 top-[-120px] h-[760px] w-[1100px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(254_95_4/0.28),transparent)]" />
        <Reveal className="relative mx-auto mb-14 max-w-3xl px-5 text-center">
          <p className="text-[15px] font-semibold text-primary">И видеа</p>
          <h2 className="mt-2 text-[32px] font-semibold leading-[1.08] tracking-[-0.04em] sm:text-[52px]">Reels, които правим сами.</h2>
          <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-white/70">
            AI пише сценария, рисува всеки кадър и го озвучава. После ги сглобява с движение, преходи и субтитри, които светват дума по дума, и слага вашето лого накрая.
          </p>
        </Reveal>
        <Reveal delay={120} className="relative">
          <ReelsShowcase />
        </Reveal>
      </section>

      {/* ================= HOW IT WORKS (timeline) ================= */}
      <section id="how" className="relative scroll-mt-16 px-5 py-28 sm:py-36">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-[15px] font-semibold text-primary-ink">Как работи</p>
          <h2 className="mt-3 text-[36px] font-semibold leading-[1.06] tracking-[-0.04em] text-ink sm:text-[56px]">
            От сайт до клиенти.
            <br />
            <span className="text-subtle">В пет стъпки.</span>
          </h2>
        </Reveal>

        <div className="relative mx-auto mt-20 max-w-6xl">
          <ScrollRail className="bottom-0 left-1/2 top-0 -translate-x-1/2" />
          <div className="relative space-y-28 sm:space-y-36">
            {STEPS.map((s) => (
              <div key={s.n} id={s.id} className="relative scroll-mt-24">
                <Reveal className="relative mx-auto max-w-2xl bg-white pb-10 text-center">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-white text-[14px] font-semibold tabular-nums text-primary-ink shadow-card ring-1 ring-black/[0.06]">
                    {s.n}
                  </span>
                  <h3 className="mt-6 text-[32px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[46px]">{s.title}</h3>
                  <p className="mx-auto mt-4 max-w-xl text-[17px] leading-relaxed text-muted sm:text-[19px]">{s.text}</p>
                </Reveal>
                <Reveal delay={120} className="relative">
                  {s.visual}
                </Reveal>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= NETWORKS ================= */}
      <section className="bg-canvas py-28 sm:py-32">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal className="mx-auto max-w-3xl text-center">
            <h2 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[50px]">
              Всички мрежи.
              <br />
              <span className="text-subtle">Една връзка.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[17px] text-muted">Свързвате всеки канал веднъж. После планът излиза навсякъде сам.</p>
          </Reveal>
          <div className="mx-auto mt-14 grid max-w-4xl grid-cols-3 gap-3 sm:gap-4">
            {NETWORKS.map((n, i) => (
              <Reveal key={n.name} delay={i * 80}>
                <div className="lift flex h-full flex-col items-center gap-3 rounded-[20px] bg-white px-2 py-5 text-center shadow-card ring-1 ring-black/[0.04] sm:rounded-[24px] sm:p-6">
                  <NetworkLogo kind={n.kind} size={56} />
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold leading-tight tracking-tight text-ink sm:text-[17px]">{n.name}</div>
                    <div className="mt-1 text-[12px] leading-snug text-muted sm:text-[13px]">{n.note}</div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ================= MORE ================= */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-28 sm:py-32">
        <Reveal className="max-w-3xl">
          <p className="text-[15px] font-semibold text-primary-ink">И още</p>
          <h2 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[50px]">
            Цял маркетинг отдел.
            <br />
            <span className="text-subtle">В едно табло.</span>
          </h2>
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: <IconSparkles size={22} />, t: "AI научава бизнеса", d: "Какво продавате, на кого и на каква цена. Пише в тона на вашия бранд." },
            { icon: <IconPage size={22} />, t: "Визии с вашето лого", d: "Всяка визия 4:5 е нарисувана за поста: снимка, заглавие, цена в евро и логото ви." },
            { icon: <IconReel size={22} />, t: "Reels с глас", d: "Сценарий, кадри, озвучаване, субтитри дума по дума и преходи. Без камера." },
            { icon: <IconCalendar size={22} />, t: "Месечен календар", d: "Колко поста на седмица и в колко часа. Целият месец пред очите ви." },
            { icon: <IconCheck size={22} />, t: "Одобрение с един клик", d: "Първия месец одобрявате плана. После автопилотът може да работи сам." },
            { icon: <IconBroadcast size={22} />, t: "YouTube Shorts", d: "Видеата от плана излизат и като Shorts във вашия YouTube канал." },
          ].map((f, i) => (
            <Reveal key={f.t} delay={(i % 3) * 90}>
              <Feature icon={f.icon} title={f.t} text={f.d} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* ================= PRICING ================= */}
      <section id="pricing" className="scroll-mt-16 border-t border-line bg-canvas/60 px-5 py-28 sm:py-32">
        <div className="mx-auto max-w-4xl">
          <Reveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[50px]">
              Цял месец публикации.
              <br />
              <span className="text-subtle">От {euro(PLANS.basic.cents)}.</span>
            </h2>
            <p className="mt-5 text-[17px] leading-relaxed text-muted">Първите {TRIAL_DAYS} дни са безплатни и без карта. После избирате план за бизнеса си.</p>
          </Reveal>
          <Reveal delay={100} className="mt-14">
            <PlanCards
              action={(p, dark) => (
                <Link href="/register" className={`press flex w-full items-center justify-center rounded-full px-5 py-3 text-[15px] font-semibold ${dark ? "bg-primary text-on-primary hover:bg-primary-hover" : "bg-ink text-white hover:bg-black"}`}>
                  Пробвай безплатно {TRIAL_DAYS} дни
                </Link>
              )}
              note={() => "Без карта. Отказвате по всяко време."}
            />
          </Reveal>
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section id="faq" className="scroll-mt-16 border-t border-line bg-white px-5 py-28 sm:py-32">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr]">
          <Reveal>
            <p className="text-[15px] font-semibold text-primary-ink">Въпроси</p>
            <h2 className="mt-3 text-[34px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[46px]">Честите въпроси.</h2>
            <p className="mt-4 max-w-sm text-[17px] text-muted">Не намирате отговора? Започнете и вижте таблото сами, отнема минути.</p>
          </Reveal>
          <Reveal delay={100}>
            <div className="divide-y divide-line rounded-[28px] bg-canvas/60 px-2 ring-1 ring-black/[0.04]">
              {FAQ.map((f) => (
                <details key={f.q} className="faq group px-4 sm:px-6">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[16px] font-semibold text-ink sm:text-[17px] [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-ink-2 shadow-card transition-transform duration-500 ease-out-expo group-open:rotate-90">
                      <IconChevron size={16} />
                    </span>
                  </summary>
                  <p className="pb-6 pr-10 text-[15px] leading-relaxed text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section id="final-cta" className="px-5 pb-24">
        <Reveal>
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-[#121312] px-6 py-20 text-center text-white sm:py-28">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute -left-40 -top-24 h-[560px] w-[560px] bg-[radial-gradient(closest-side,rgb(254_95_4/0.3),transparent)] sm:animate-drift-a" />
              <div className="absolute -bottom-40 -right-32 h-[560px] w-[560px] bg-[radial-gradient(closest-side,rgb(254_95_4/0.18),transparent)] sm:animate-drift-b" />
            </div>
            <div className="relative">
              <BrandMark size={72} className="mx-auto mb-8 text-white" />
              <h2 className="mx-auto max-w-3xl text-[34px] font-semibold leading-[1.06] tracking-[-0.04em] sm:text-[54px]">
                Следващият ви клиент
                <br />
                <span className="gradient-text">е на един пост разстояние.</span>
              </h2>
              <p className="mx-auto mt-5 max-w-lg text-[18px] text-white/70">Въведете сайта си и пробвайте {TRIAL_DAYS} дни безплатно.</p>
              <div className="mt-9">
                <SiteInput size="md" dark />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <StickyTrial />

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-muted">
          <Brand />
          <div className="flex flex-wrap gap-x-6 gap-y-2 whitespace-nowrap">
            <a href="#how" className="hover:text-ink">Как работи</a>
            <a href="#pricing" className="hover:text-ink">Цени</a>
            <a href="#faq" className="hover:text-ink">Въпроси</a>
            <Link href="/privacy" className="hover:text-ink">Поверителност</Link>
            <Link href="/terms" className="hover:text-ink">Условия</Link>
          </div>
          <span>© {new Date().getFullYear()} NEO Social Pro</span>
        </div>
      </footer>
    </div>
  );
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="lift h-full rounded-[28px] bg-canvas p-7">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-primary shadow-card">{icon}</span>
      <h3 className="mt-6 text-[20px] font-semibold tracking-[-0.02em] text-ink">{title}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">{text}</p>
    </div>
  );
}
