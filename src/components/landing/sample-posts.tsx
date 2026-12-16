import { IconBubble, IconHeart, IconPlay, IconSend } from "@/components/icons";

export type SamplePost = {
  biz: string;
  initials: string;
  tint: string;
  network: "Instagram" | "Facebook" | "Reel";
  when: string;
  caption: string;
  bg: string;
  ink: string;
  kicker: string;
  title: string;
  foot?: string;
};

export const SAMPLE_POSTS: SamplePost[] = [
  {
    biz: "Пекарна Златно зърно",
    initials: "ЗЗ",
    tint: "#c98a2b",
    network: "Instagram",
    when: "Пон · 07:30",
    caption: "Първият хляб излиза в 6:00. Минете на път за работа ☕",
    bg: "linear-gradient(160deg,#fbf1e2 0%,#f4dcc0 100%)",
    ink: "#5a3410",
    kicker: "Всяка сутрин",
    title: "Топъл хляб\nот 6:00",
    foot: "ул. Шипка 14",
  },
  {
    biz: "Студио Ема",
    initials: "СЕ",
    tint: "#d65a7c",
    network: "Facebook",
    when: "Вт · 11:00",
    caption: "Свободни часове в четвъртък и петък. Пишете ни за запазване.",
    bg: "linear-gradient(160deg,#fde8ee 0%,#f7c9d6 100%)",
    ink: "#6b1d35",
    kicker: "Само тази седмица",
    title: "−20%\nна боядисване",
  },
  {
    biz: "Бистро Мента",
    initials: "БМ",
    tint: "#2f9e62",
    network: "Instagram",
    when: "Ср · 11:45",
    caption: "Днес: крем супа от тиква, пиле с ориз и домашен сладкиш.",
    bg: "linear-gradient(160deg,#e6f6ea 0%,#c9ecd4 100%)",
    ink: "#174d2f",
    kicker: "Обедно меню",
    title: "Три ястия\n9,90 €",
    foot: "12:00 – 15:00",
  },
  {
    biz: "Дент Клиник",
    initials: "ДК",
    tint: "#2f7de1",
    network: "Reel",
    when: "Чет · 18:00",
    caption: "Кратко видео: кои навици пазят зъбите здрави години наред.",
    bg: "linear-gradient(160deg,#e7f1ff 0%,#cfe2ff 100%)",
    ink: "#123d75",
    kicker: "Видео · 30 сек",
    title: "3 навика за\nздрави зъби",
  },
  {
    biz: "Хотел Панорама",
    initials: "ХП",
    tint: "#3a8fb7",
    network: "Instagram",
    when: "Пет · 17:00",
    caption: "Два дни, гледка към върховете и закуска на терасата.",
    bg: "linear-gradient(170deg,#e3f2fb 0%,#fbe6d4 100%)",
    ink: "#1b4a63",
    kicker: "Уикенд в планината",
    title: "2 нощувки\nот 89 €",
  },
  {
    biz: "Фитнес Пулс",
    initials: "ФП",
    tint: "#7a9b11",
    network: "Reel",
    when: "Съб · 09:00",
    caption: "Тренировка за 15 минути у дома, без уреди.",
    bg: "linear-gradient(160deg,#f2fadc 0%,#dff2b0 100%)",
    ink: "#3a4a07",
    kicker: "Видео · 45 сек",
    title: "15 минути.\nБез уреди.",
  },
  {
    biz: "Цветарница Лале",
    initials: "ЦЛ",
    tint: "#9b5bd0",
    network: "Facebook",
    when: "Нед · 10:30",
    caption: "Букетът на седмицата е с ранункули и евкалипт.",
    bg: "linear-gradient(160deg,#f3eafc 0%,#fde4ef 100%)",
    ink: "#4a2370",
    kicker: "Букет на седмицата",
    title: "Ранункули\nи евкалипт",
    foot: "Доставка днес",
  },
  {
    biz: "Авто Плюс",
    initials: "АП",
    tint: "#4b5563",
    network: "Instagram",
    when: "Пон · 16:00",
    caption: "Нова доставка: 12 автомобила с пълна сервизна история.",
    bg: "linear-gradient(160deg,#f1f3f6 0%,#dde3ea 100%)",
    ink: "#1f2937",
    kicker: "Нова доставка",
    title: "12 коли\nс история",
  },
];

function NetBadge({ n }: { n: SamplePost["network"] }) {
  const label = n === "Reel" ? "Reel" : n;
  const color = n === "Facebook" ? "#0a66ff" : n === "Instagram" ? "#d62976" : "#0a84ff";
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-ink-2 ring-1 ring-black/[0.04] backdrop-blur">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

export function PostCard({ p, className = "" }: { p: SamplePost; className?: string }) {
  return (
    <article className={`w-[248px] shrink-0 overflow-hidden rounded-[24px] bg-white shadow-card ring-1 ring-black/[0.05] transition-transform duration-500 ease-out-expo hover:-translate-y-1 ${className}`}>
      <header className="flex items-center gap-2.5 px-3.5 pb-2.5 pt-3">
        <span className="grid h-8 w-8 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: p.tint }}>
          {p.initials}
        </span>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[12.5px] font-semibold text-ink">{p.biz}</div>
          <div className="text-[11px] text-subtle">{p.when}</div>
        </div>
      </header>
      <div className="relative mx-2.5 aspect-[4/5] overflow-hidden rounded-[18px] p-4" style={{ background: p.bg, color: p.ink }}>
        <div className="flex items-start justify-between">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] opacity-70">{p.kicker}</span>
          <NetBadge n={p.network} />
        </div>
        <div className="absolute inset-x-4 bottom-4">
          <div className="whitespace-pre-line text-[26px] font-semibold leading-[1.02] tracking-[-0.035em]">{p.title}</div>
          {p.foot && <div className="mt-2 text-[11px] font-medium opacity-70">{p.foot}</div>}
        </div>
        {p.network === "Reel" && (
          <span className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/70 text-ink shadow-pop backdrop-blur">
            <IconPlay size={16} className="translate-x-[1px]" />
          </span>
        )}
        <span className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/40 blur-2xl" />
      </div>
      <div className="flex items-center gap-3 px-3.5 pt-2.5 text-ink-2">
        <IconHeart size={17} />
        <IconBubble size={16} />
        <IconSend size={16} />
      </div>
      <p className="line-clamp-2 px-3.5 pb-3.5 pt-1.5 text-[12px] leading-snug text-ink-2">{p.caption}</p>
    </article>
  );
}

/** Endless, hover-pausing strip of example posts. */
export function PostMarquee({ reverse = false, posts = SAMPLE_POSTS }: { reverse?: boolean; posts?: SamplePost[] }) {
  const list = [...posts, ...posts];
  return (
    <div className="mask-fade-x group overflow-hidden py-3">
      <div
        className="flex w-max animate-marquee gap-4 group-hover:[animation-play-state:paused]"
        style={{ animationDuration: "60s", animationDirection: reverse ? "reverse" : "normal" }}
      >
        {list.map((p, i) => (
          <PostCard key={`${p.biz}-${i}`} p={p} />
        ))}
      </div>
    </div>
  );
}
