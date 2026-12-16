import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getUser } from "@/lib/auth";
import { Brand } from "@/components/brand";
import { HeroVisual } from "@/components/landing/hero-visual";
import { ReelsShowcase, VisualMarquee } from "@/components/landing/showcase";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteInput } from "@/components/landing/site-input";
import { AutopilotVisual, PlanVisual, ResultsVisual, ScanVisual } from "@/components/landing/step-visuals";
import { WordRotator } from "@/components/landing/word-rotator";
import { Reveal, ScrollRail } from "@/components/motion";
import { IconBroadcast, IconCalendar, IconCheck, IconChevron, IconPage, IconReel, IconSparkles } from "@/components/icons";
import { NetworkLogo } from "@/components/network-logo";

const BUSINESSES = ["пекарната", "салона", "ресторанта", "клиниката", "магазина", "хотела", "фитнеса", "автокъщата"];

const STEPS = [
  {
    n: "01",
    title: "Въведете сайта си.",
    text: "AI чете сайта и научава какво продавате, на кого и на каква цена. Взима логото и цветовете на бранда ви.",
    visual: <ScanVisual />,
  },
  {
    n: "02",
    id: "plan",
    title: "Получавате план за месеца.",
    text: "AI пише всеки пост и рисува визията му с вашето лого, а между тях слага Reels с глас и субтитри. Одобрявате с един клик.",
    visual: <PlanVisual />,
  },
  {
    n: "03",
    title: "Публикува се само.",
    text: "Автопилотът качва всеки пост и Reel във Facebook и Instagram в точния час. Вие не правите нищо.",
    visual: <AutopilotVisual />,
  },
  {
    n: "04",
    title: "Идват последователи и клиенти.",
    text: "Reels стигат до хора, които още не ви следват, а всеки пост ги кани да ви пишат.",
    visual: <ResultsVisual />,
  },
];

const NETWORKS = [
  { kind: "facebook_page", name: "Facebook страница", note: "Постове и Reels" },
  { kind: "instagram", name: "Instagram", note: "Постове и Reels" },
  { kind: "youtube", name: "YouTube", note: "Видеата като Shorts" },
  { kind: "telegram", name: "Telegram", note: "Канал или група" },
  { kind: "discourse", name: "Форуми", note: "Общности на Discourse" },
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
    a: "Facebook страница и Instagram бизнес профил (постове и Reels). По желание видеата излизат и като YouTube Shorts, а планът и в Telegram канал или форум на Discourse.",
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
    q: "Може ли да публикува във всеки форум?",
    a: "Само във форуми, които позволяват свързване на акаунт (Discourse). Повечето български форуми нямат такава връзка, а автоматичното пускане там се води спам.",
  },
  {
    q: "Публикува ли се във Facebook групи?",
    a: "Facebook не позволява на програми да публикуват в групи. Затова постовете канят хората във вашата група с линк към нея.",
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
          <div className="absolute -left-[10%] top-[-12%] h-[620px] w-[620px] animate-drift-a rounded-full bg-[#c9f5d6] opacity-70 blur-[110px]" />
          <div className="absolute right-[-8%] top-[-6%] h-[560px] w-[560px] animate-drift-b rounded-full bg-[#cfe2ff] opacity-80 blur-[110px]" />
          <div className="absolute left-[35%] top-[30%] h-[480px] w-[480px] animate-drift-c rounded-full bg-[#ffe1ea] opacity-60 blur-[120px]" />
          <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-b from-transparent to-white" />
        </div>

        <div className="relative mx-auto max-w-5xl px-5 text-center">
          <div className="animate-fade-up">
            <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-ink-2 shadow-card ring-1 ring-black/[0.05]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-green opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-green" />
              </span>
              AI план за месеца · визии и видеа · Facebook и Instagram
            </span>
          </div>
          <h1
            className="mt-7 animate-fade-up text-[40px] font-semibold leading-[1.04] tracking-[-0.045em] text-ink sm:text-[62px] lg:text-[76px]"
            style={{ animationDelay: "90ms" }}
          >
            Постове за <WordRotator words={BUSINESSES} className="text-primary" /> ви.
            <br />
            <span className="gradient-text">Публикуват се сами.</span>
          </h1>
          <p
            className="mx-auto mt-7 max-w-2xl animate-fade-up text-[18px] leading-relaxed text-muted sm:text-[21px]"
            style={{ animationDelay: "180ms" }}
          >
            Въведете сайта си. AI научава бизнеса ви, прави план за месеца с готови визии и видеа с вашето лого и ги публикува сам във Facebook и Instagram.
          </p>
          <div className="mt-9 animate-fade-up" style={{ animationDelay: "270ms" }}>
            <SiteInput />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-muted">
              <span className="flex items-center gap-1.5"><NetworkLogo kind="facebook_page" size={18} /> Facebook</span>
              <span className="flex items-center gap-1.5"><NetworkLogo kind="instagram" size={18} /> Instagram</span>
              <span className="flex items-center gap-1.5"><NetworkLogo kind="youtube" size={18} /> YouTube</span>
              <span className="flex items-center gap-1.5"><NetworkLogo kind="telegram" size={18} /> Telegram</span>
              <Link href="/login" className="font-medium text-primary hover:underline">Вече имате акаунт? Вход</Link>
            </div>
          </div>
        </div>

        <div className="relative mt-14 animate-fade-up px-5 sm:mt-16" style={{ animationDelay: "380ms" }}>
          <HeroVisual />
        </div>
      </section>

      {/* ================= REAL VISUALS ================= */}
      <section className="relative border-y border-line bg-canvas/70 py-16 sm:py-20">
        <Reveal className="mx-auto mb-10 max-w-3xl px-5 text-center">
          <p className="text-[15px] font-semibold text-primary">Направени от платформата</p>
          <h2 className="mt-2 text-[32px] font-semibold leading-[1.08] tracking-[-0.04em] text-ink sm:text-[46px]">Визии като от рекламна агенция.</h2>
          <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-muted">
            Всяка е нарисувана от AI за конкретен пост: снимката, думите, цветовете на бранда. Без шаблони, кирилицата винаги е изписана правилно.
          </p>
        </Reveal>
        <VisualMarquee />
        <VisualMarquee reverse offset={5} />
        <p className="mt-6 text-center text-[12px] text-subtle">Примерни бизнеси. Вашите визии са с вашето лого, цветове и продукти.</p>
      </section>

      {/* ================= REELS ================= */}
      <section className="relative overflow-hidden bg-[#0b0b0d] py-24 text-white sm:py-32">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-[#0a84ff] opacity-25 blur-[140px]" />
        <Reveal className="relative mx-auto mb-14 max-w-3xl px-5 text-center">
          <p className="text-[15px] font-semibold text-[#64d2ff]">И видеа</p>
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
          <p className="text-[15px] font-semibold text-primary">Как работи</p>
          <h2 className="mt-3 text-[36px] font-semibold leading-[1.06] tracking-[-0.04em] text-ink sm:text-[56px]">
            От сайт до клиенти.
            <br />
            <span className="text-subtle">В четири стъпки.</span>
          </h2>
        </Reveal>

        <div className="relative mx-auto mt-20 max-w-6xl">
          <ScrollRail className="bottom-0 left-1/2 top-0 -translate-x-1/2" />
          <div className="relative space-y-28 sm:space-y-36">
            {STEPS.map((s) => (
              <div key={s.n} id={s.id} className="relative scroll-mt-24">
                <Reveal className="relative mx-auto max-w-2xl bg-white pb-10 text-center">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-white text-[14px] font-semibold tabular-nums text-primary shadow-card ring-1 ring-black/[0.06]">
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
          <div className="mt-14 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {NETWORKS.map((n, i) => (
              <Reveal key={n.name} delay={(i % 5) * 80}>
                <div className="lift flex h-full flex-col items-center gap-3 rounded-[24px] bg-white p-5 text-center shadow-card ring-1 ring-black/[0.04] sm:p-6">
                  <NetworkLogo kind={n.kind} size={56} />
                  <div className="min-w-0">
                    <div className="text-[16px] font-semibold tracking-tight text-ink sm:text-[17px]">{n.name}</div>
                    <div className="text-[13px] text-muted">{n.note}</div>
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
          <p className="text-[15px] font-semibold text-primary">И още</p>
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
            { icon: <IconBroadcast size={22} />, t: "YouTube, Telegram, форуми", d: "Видеата излизат и като YouTube Shorts, а планът и в Telegram или форум на Discourse." },
          ].map((f, i) => (
            <Reveal key={f.t} delay={(i % 3) * 90}>
              <Feature icon={f.icon} title={f.t} text={f.d} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* ================= FAQ ================= */}
      <section id="faq" className="scroll-mt-16 border-t border-line bg-white px-5 py-28 sm:py-32">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr]">
          <Reveal>
            <p className="text-[15px] font-semibold text-primary">Въпроси</p>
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
      <section className="px-5 pb-24">
        <Reveal>
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-canvas px-6 py-20 text-center sm:py-28">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute -left-20 top-0 h-80 w-80 animate-drift-a rounded-full bg-[#c9f5d6] opacity-80 blur-[90px]" />
              <div className="absolute -right-10 bottom-0 h-80 w-80 animate-drift-b rounded-full bg-[#cfe2ff] opacity-90 blur-[90px]" />
            </div>
            <div className="relative">
              <h2 className="mx-auto max-w-3xl text-[34px] font-semibold leading-[1.06] tracking-[-0.04em] text-ink sm:text-[54px]">
                Следващият ви клиент
                <br />
                <span className="gradient-text">е на един пост разстояние.</span>
              </h2>
              <p className="mx-auto mt-5 max-w-lg text-[18px] text-muted">Въведете сайта си и вижте плана си след минути.</p>
              <div className="mt-9">
                <SiteInput size="md" dark />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-[13px] text-muted">
          <Brand />
          <div className="flex gap-6">
            <a href="#how" className="hover:text-ink">Как работи</a>
            <a href="#faq" className="hover:text-ink">Въпроси</a>
            <Link href="/privacy" className="hover:text-ink">Поверителност</Link>
            <Link href="/terms" className="hover:text-ink">Условия</Link>
          </div>
          <span>© {new Date().getFullYear()} Neo Organic Marketing</span>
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
