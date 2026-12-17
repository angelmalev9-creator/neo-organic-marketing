"use client";
import { CountUp, useInViewTick } from "@/components/motion";
import { IconBubble, IconCheck, IconHeart, IconMessage, IconReel, IconPage, IconSparkles, IconTarget, IconUsers } from "@/components/icons";
import { PLAN_VISUALS, SAMPLE_VISUALS } from "./showcase";
import { sized } from "@/lib/sample-img";

/* ------------------------------------------------------------------ */
/* 01 · The site gets read and a brand profile appears                  */
/* ------------------------------------------------------------------ */

const PROFILE = [
  { label: "Тон", value: "Топъл, близък, с усмивка", icon: IconMessage },
  { label: "Клиенти", value: "Семейства и хора на път за работа", icon: IconUsers },
  { label: "Какво ги боли", value: "Нямат време сутрин, искат пресен хляб", icon: IconTarget },
  { label: "Тренд сега", value: "Празнични сладкиши и подаръчни кошници", icon: IconSparkles },
];

export function ScanVisual() {
  const [ref, tick] = useInViewTick<HTMLDivElement>(850);
  const stage = tick % (PROFILE.length + 6);
  const shown = Math.min(PROFILE.length, stage);
  const done = stage > PROFILE.length;

  return (
    <div ref={ref} className="relative mx-auto grid grid-cols-[minmax(0,1fr)] max-w-5xl items-center gap-6 md:grid-cols-[1.3fr_1fr]">
      {/* browser */}
      <div className="relative overflow-hidden rounded-[22px] bg-white shadow-float ring-1 ring-black/[0.06]">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <span className="flex gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <i className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <i className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          </span>
          <span className="mx-auto flex items-center gap-1.5 rounded-full bg-canvas px-4 py-1 text-[12px] font-medium text-muted">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden="true">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 018 0v3" />
            </svg>
            zlatnozarno.bg
          </span>
        </div>
        <div className="relative aspect-[16/10] overflow-hidden bg-[#fbf5ec] p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-[13px] font-bold text-[#5a3410]">
              <span className="h-6 w-6 rounded-full bg-[#c98a2b]" /> Златно зърно
            </span>
            <span className="hidden gap-3 sm:flex">
              {[44, 36, 40].map((w) => (
                <i key={w} className="h-2 rounded-full bg-[#5a3410]/15" style={{ width: w }} />
              ))}
            </span>
          </div>
          <div className="mt-6 grid grid-cols-[1.1fr_1fr] gap-5 sm:mt-10">
            <div>
              <div className="h-2 w-24 rounded-full bg-[#c98a2b]/40" />
              <div className="mt-3 text-[20px] font-bold leading-[1.05] tracking-tight text-[#3d2208] sm:text-[28px]">
                Хлябът
                <br />
                на квартала.
              </div>
              <div className="mt-3 space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-[#5a3410]/10" />
                <div className="h-1.5 w-4/5 rounded-full bg-[#5a3410]/10" />
              </div>
              <div className="mt-4 inline-block rounded-full bg-[#c98a2b] px-3 py-1.5 text-[10px] font-semibold text-white">Поръчай</div>
            </div>
            <div className="rounded-[14px] bg-[linear-gradient(150deg,#f4dcc0,#e7b98a)]" />
          </div>

          {/* scanning band */}
          <div
            className="pointer-events-none absolute inset-0 animate-scan"
            style={{ background: "linear-gradient(180deg, transparent 0%, rgba(10,132,255,0) 70%, rgba(10,132,255,0.12) 96%, rgba(10,132,255,0.85) 100%)" }}
          />

          {/* pinned findings */}
          {[
            { k: 1, text: "Тон", cls: "left-[30%] top-[27%]" },
            { k: 2, text: "Клиенти", cls: "right-[10%] top-[34%]" },
            { k: 3, text: "Продава", cls: "left-[24%] bottom-[12%]" },
          ].map((t) => (
            <span
              key={t.text}
              className={`glass absolute inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink shadow-pop ring-1 ring-black/[0.05] transition-all duration-500 ease-spring ${t.cls} ${
                shown >= t.k ? "scale-100 opacity-100" : "scale-75 opacity-0"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {t.text}
            </span>
          ))}
        </div>
      </div>

      {/* brand profile */}
      <div className="rounded-[24px] bg-white p-5 shadow-float ring-1 ring-black/[0.06]">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#c98a2b] text-[13px] font-bold text-white">ЗЗ</span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold text-ink">Пекарна Златно зърно</div>
            <div className="text-[12px] text-muted">AI профил на бизнеса</div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors duration-500 ${
              done ? "bg-success-soft text-success" : "bg-info-soft text-info"
            }`}
          >
            {done ? <IconCheck size={11} strokeWidth={3} /> : <span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" />}
            {done ? "Готово" : "Анализира"}
          </span>
        </div>
        <ul className="mt-4 space-y-3">
          {PROFILE.map((r, i) => {
            const on = i < shown;
            return (
              <li key={r.label} className="flex items-start gap-3">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl transition-colors duration-500 ${on ? "bg-info-soft text-info" : "bg-canvas text-subtle"}`}>
                  <r.icon size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-medium text-subtle">{r.label}</div>
                  <div className="relative mt-0.5 h-[18px]">
                    <span
                      className={`absolute inset-0 truncate text-[13px] font-medium text-ink transition-all duration-700 ease-out-expo ${
                        on ? "translate-y-0 opacity-100 blur-none" : "translate-y-1 opacity-0 blur-[4px]"
                      }`}
                    >
                      {r.value}
                    </span>
                    <span className={`absolute left-0 top-1 h-2.5 w-4/5 rounded-full bg-canvas transition-opacity duration-500 ${on ? "opacity-0" : "opacity-100"}`} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-5 flex items-center justify-between">
          <div className="flex gap-1.5">
            {["#c98a2b", "#fbf5ec", "#3d2208", "#e7b98a"].map((c, i) => (
              <span
                key={c}
                className={`h-6 w-6 rounded-lg ring-1 ring-black/[0.06] transition-all duration-500 ease-spring ${done ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
                style={{ background: c, transitionDelay: `${i * 70}ms` }}
              />
            ))}
          </div>
          <span className="text-[11px] font-medium text-muted">{done ? "Палитра от сайта" : "Чете сайта…"}</span>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-canvas">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#30d158] via-[#00c7be] to-[#0a84ff] transition-[width] duration-700 ease-out-expo"
            style={{ width: `${((done ? PROFILE.length : shown) / PROFILE.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 02 · A ready plan for the next four weeks                            */
/* ------------------------------------------------------------------ */

const DAYS = ["Пон", "Вт", "Ср", "Чет", "Пет", "Съб", "Нед"];
// cells (0..27) that get a post, in the order they appear (one different visual each)
const ORDER = [0, 2, 4, 5, 7, 9, 10, 12, 13, 15, 16, 18, 19, 21, 22, 23, 25, 26, 27, 1, 8, 17, 24].slice(0, PLAN_VISUALS.length);
const TODAY = 9;

export function PlanVisual() {
  const [ref, tick] = useInViewTick<HTMLDivElement>(150);
  const cycle = ORDER.length + 34;
  const filled = Math.min(ORDER.length, tick % cycle);
  const rank = new Map<number, number>(ORDER.map((c, i) => [c, i] as [number, number]));

  return (
    <div ref={ref} className="mx-auto max-w-4xl rounded-[28px] bg-white p-5 shadow-float ring-1 ring-black/[0.06] sm:p-7">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-muted">Вашият план</div>
          <div className="text-[19px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[26px]">Следващите 4 седмици</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[40px] font-semibold leading-none tracking-[-0.05em] text-primary tabular-nums sm:text-[52px]">{filled}</div>
          <div className="text-[12px] font-medium text-muted">готови поста</div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {DAYS.map((d) => (
          <div key={d} className="pb-1 text-center text-[11px] font-semibold text-subtle">
            {d}
          </div>
        ))}
        {Array.from({ length: 28 }, (_, c) => {
          const r = rank.get(c);
          const has = r !== undefined && r < filled;
          const v = r !== undefined ? PLAN_VISUALS[r] : null;
          const past = c < TODAY;
          const today = c === TODAY;
          return (
            <div
              key={c}
              // The posts' own 4:5 shape, so every visual shows whole at any width.
              className={`relative aspect-[4/5] rounded-[8px] sm:rounded-[14px] ${today ? "ring-2 ring-primary ring-offset-2" : ""} ${has ? "" : "bg-canvas"}`}
            >
              {has && v && (
                <div key={`${c}-${Math.floor(tick / cycle)}`} className="absolute inset-0 animate-cell-in overflow-hidden rounded-[8px] bg-cover bg-center shadow-card ring-1 ring-black/[0.05] sm:rounded-[14px]" style={{ backgroundImage: `url(${sized(v.src, 256)})` }}>
                  {v.net === "reel" ? (
                    // A video's thumbnail: its cover with a play button above the headline.
                    <span className="absolute left-1/2 top-[34%] grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/25 text-white shadow-[0_4px_14px_rgba(0,0,0,.35)] ring-1 ring-white/60 backdrop-blur-md sm:h-10 sm:w-10">
                      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="h-2.5 w-2.5 translate-x-[1px] sm:h-4 sm:w-4">
                        <path d="M7 4.5v15l13-7.5z" />
                      </svg>
                    </span>
                  ) : null}
                  <span
                    className="absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full ring-2 ring-white sm:bottom-2 sm:left-2 sm:h-2 sm:w-2"
                    style={{ background: v.net === "facebook" ? "#0a66ff" : v.net === "instagram" ? "#d62976" : "#7d4cff" }}
                  />
                  {past && (
                    <span className="absolute bottom-1 right-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-success text-white sm:bottom-1.5 sm:right-1.5 sm:h-5 sm:w-5">
                      <IconCheck size={10} strokeWidth={3.2} />
                    </span>
                  )}
                </div>
              )}
              {today && (
                <span className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-primary px-1.5 py-px text-[9px] font-bold text-white sm:text-[10px]">днес</span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-medium text-muted">
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#0a66ff]" /> Facebook</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#d62976]" /> Instagram</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#7d4cff]" /> Reels</span>
        <span className="flex items-center gap-1.5">
          <span className="grid h-4 w-4 place-items-center rounded-full bg-success text-white"><IconCheck size={9} strokeWidth={3.2} /></span> публикувано
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 03 · Autopilot publishes on time                                      */
/* ------------------------------------------------------------------ */

const QUEUE = [
  { time: "08:00", net: "Instagram", p: 0 },
  { time: "11:30", net: "Facebook", p: 2 },
  { time: "14:00", net: "Reel", p: 3 },
  { time: "17:30", net: "Instagram", p: 4 },
  { time: "20:00", net: "Facebook", p: 6 },
] as const;

export function AutopilotVisual() {
  const [ref, tick] = useInViewTick<HTMLDivElement>(1300);
  const cycle = QUEUE.length * 2 + 3;
  const t = tick % cycle;
  const step = Math.floor(t / 2);
  const publishing = t % 2 === 0;

  return (
    <div ref={ref} className="mx-auto grid grid-cols-[minmax(0,1fr)] max-w-4xl gap-5 md:grid-cols-[1fr_260px]">
      <div className="rounded-[28px] bg-white p-5 shadow-float ring-1 ring-black/[0.06] sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[13px] font-medium text-muted">Днес</div>
            <div className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Опашка за публикуване</div>
          </div>
          <span className="flex items-center gap-2 rounded-full bg-canvas py-1.5 pl-3 pr-1.5 text-[12px] font-semibold text-ink">
            Автопилот
            <span className="relative h-6 w-10 rounded-full bg-brand-green">
              <span className="absolute right-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-pop" />
            </span>
          </span>
        </div>
        <ul className="mt-4 space-y-2">
          {QUEUE.map((q, i) => {
            const v = SAMPLE_VISUALS[q.p % SAMPLE_VISUALS.length];
            const status = i < step ? "done" : i === step ? (publishing ? "now" : "done") : "wait";
            return (
              <li
                key={q.time}
                className={`flex items-center gap-3 rounded-2xl p-2.5 transition-all duration-700 ease-out-expo ${
                  i === step ? "bg-canvas ring-1 ring-black/[0.04]" : ""
                }`}
              >
                <span className="h-12 w-10 shrink-0 rounded-xl bg-cover bg-center ring-1 ring-black/[0.05]" style={{ backgroundImage: `url(${sized(v.src, 256)})` }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold text-ink">{v.biz}</div>
                  <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[12px] text-muted">
                    {q.net === "Facebook" ? <IconPage size={13} className="shrink-0" /> : <IconReel size={13} className="shrink-0" />}
                    <span className="truncate">
                      {q.net === "Reel" ? (
                        <>
                          <span className="sm:hidden">FB + IG Reel</span>
                          <span className="hidden sm:inline">Facebook + Instagram Reel</span>
                        </>
                      ) : (
                        q.net
                      )}
                      <span className="hidden sm:inline"> · {q.time}</span>
                    </span>
                  </div>
                </div>
                {status === "done" ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-semibold text-success">
                    <IconCheck size={11} strokeWidth={3} /> <span className="sm:hidden">{q.time}</span>
                    <span className="hidden sm:inline">Публикувано</span>
                  </span>
                ) : status === "now" ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-info-soft px-2.5 py-1 text-[11px] font-semibold text-info">
                    <span className="h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent" /> Качва се
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-semibold text-muted">{q.time}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-1 flex-col justify-between rounded-[24px] bg-white p-5 shadow-card ring-1 ring-black/[0.05]">
          <div className="text-[13px] font-medium text-muted">Публикувани днес</div>
          <div className="mt-1 text-[40px] font-semibold leading-none tracking-[-0.05em] text-ink tabular-nums">{Math.min(step, QUEUE.length)}</div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-canvas">
            <div className="h-full rounded-full bg-success transition-[width] duration-700 ease-out-expo" style={{ width: `${(Math.min(step, QUEUE.length) / QUEUE.length) * 100}%` }} />
          </div>
          <div className="mt-2 text-[12px] text-muted">от {QUEUE.length} по плана</div>
        </div>
        <div className="flex flex-1 flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#e9f9ee] to-[#e6f0ff] p-5 ring-1 ring-black/[0.04]">
          <div className="text-[13px] font-medium text-ink-2">Вие направихте</div>
          <div>
            <div className="mt-1 text-[40px] font-semibold leading-none tracking-[-0.05em] text-ink">0</div>
            <div className="mt-1 text-[12px] text-ink-2">клика днес. Планът върви сам.</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 04 · Followers and inquiries grow (illustrative)                      */
/* ------------------------------------------------------------------ */

const BARS = [22, 28, 26, 34, 38, 36, 46, 52, 58, 64, 72, 84];

export function ResultsVisual() {
  const [ref, , inView] = useInViewTick<HTMLDivElement>(100000);

  return (
    <div ref={ref} className="mx-auto max-w-4xl rounded-[28px] bg-white p-5 shadow-float ring-1 ring-black/[0.06] sm:p-7">
      <div className="flex items-center justify-between">
        <div className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Последните 12 седмици</div>
        <span className="rounded-full bg-canvas px-2.5 py-1 text-[11px] font-semibold text-muted">пример</span>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        {[
          { label: "Нови последователи", value: 1284, icon: IconHeart, tone: "text-[#d6295f] bg-[#ffeef3]" },
          { label: "Достигнати хора", value: 38600, icon: IconTarget, tone: "text-info bg-info-soft" },
          { label: "Запитвания", value: 72, icon: IconBubble, tone: "text-success bg-success-soft" },
        ].map((k) => (
          // Phones: one row each (icon, number, label); wider screens: three tiles.
          <div key={k.label} className="flex items-center gap-3 rounded-[18px] bg-canvas px-3.5 py-3 sm:block sm:p-4">
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl sm:h-8 sm:w-8 ${k.tone}`}>
              <k.icon size={16} />
            </span>
            <div className="text-[22px] font-semibold tracking-[-0.04em] text-ink sm:mt-3 sm:text-[30px]">
              <CountUp value={inView ? k.value : 0} duration={1800} />
            </div>
            <div className="ml-auto text-right text-[12px] font-medium text-muted sm:ml-0 sm:text-left">{k.label}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex h-40 items-end gap-1.5 sm:gap-2.5">
        {BARS.map((h, i) => (
          <div key={i} className="flex h-full flex-1 items-end">
            <div
              className="w-full origin-bottom rounded-t-[8px] bg-gradient-to-t from-[#0a84ff] to-[#00c7be] transition-transform duration-1000 ease-out-expo"
              style={{ height: `${h}%`, transform: inView ? "scaleY(1)" : "scaleY(0)", transitionDelay: `${i * 70}ms`, opacity: 0.35 + (i / BARS.length) * 0.65 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] font-medium text-subtle">
        <span>седм. 1</span>
        <span>седм. 12</span>
      </div>
    </div>
  );
}
