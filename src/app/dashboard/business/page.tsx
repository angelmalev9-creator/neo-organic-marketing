import type { ReactNode } from "react";
import { requireBusiness } from "@/lib/business";
import { logoPixels } from "@/lib/design/render";
import { outline, outlineReads, plateFor, READS, relLum } from "@/lib/design/legible";
import type { BrandKit } from "@/lib/db/schema";
import { updateBusiness } from "@/app/actions/app";
import { findLogoOnSite, redrawAllVisuals, uploadLogo } from "@/app/actions/plan";
import { ActionForm } from "@/components/action-form";
import { PlanRunner } from "@/components/plan/plan-runner";
import { CountUp } from "@/components/motion";
import { IconBolt, IconBubble, IconFolder, IconGlobe, IconMegaphone, IconMessage, IconPage, IconSparkles, IconTarget, IconUsers } from "@/components/icons";
import { Badge, btnGhostCls, fmtDate, inputCls } from "@/components/ui";

export const maxDuration = 300;

// Each part of the profile has its own colour, so the page reads at a glance.
const TONES = {
  blue: { bg: "#e8f1fd", fg: "#0064c8", grad: "linear-gradient(135deg,#0a84ff,#5ac8fa)" },
  red: { bg: "#fdecee", fg: "#d70015", grad: "linear-gradient(135deg,#ff375f,#ff9f0a)" },
  amber: { bg: "#fff4e0", fg: "#a05a00", grad: "linear-gradient(135deg,#ff9f0a,#ffd60a)" },
  violet: { bg: "#f1ecff", fg: "#6e3ff3", grad: "linear-gradient(135deg,#7d4cff,#bf5af2)" },
  green: { bg: "#e8f7ee", fg: "#1a8f45", grad: "linear-gradient(135deg,#30d158,#00c7be)" },
  pink: { bg: "#ffeef3", fg: "#d6295f", grad: "linear-gradient(135deg,#ff2d55,#bf5af2)" },
  teal: { bg: "#e3f8f6", fg: "#0a8a83", grad: "linear-gradient(135deg,#00c7be,#0a84ff)" },
} as const;
type Tone = keyof typeof TONES;
const ROTATE: Tone[] = ["blue", "pink", "amber", "violet", "green", "teal", "red"];

export default async function BusinessPage() {
  const { business: b } = await requireBusiness();
  const a = b.analysis;
  const k = b.brand;
  const accent = k?.palette.accent || k?.accent || "#0a84ff";
  const host = b.websiteUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const stats: { id: string; label: string; value: number; tone: Tone }[] = [
    { id: "clients", label: "типа клиенти", value: a?.audience.length ?? 0, tone: "blue" },
    { id: "offers", label: "продукта и услуги", value: k?.offers.length ?? 0, tone: "green" },
    { id: "trends", label: "тренда сега", value: a?.trends.length ?? 0, tone: "violet" },
    { id: "ideas", label: "идеи за постове", value: a?.contentIdeas.length ?? 0, tone: "teal" },
  ];
  const nav = [
    a && ["clients", "Клиенти"],
    a && ["pains", "Болки"],
    a && ["objections", "Възражения"],
    a && ["trends", "Трендове"],
    k?.offers.length && ["offers", "Продукти"],
    k?.pillars.length && ["pillars", "Теми"],
    a && ["ideas", "Идеи"],
    k && ["logo", "Лого"],
    ["settings", "Данни"],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      {/* ---------------- who the business is ---------------- */}
      <section className="relative mb-5 animate-fade-up overflow-hidden rounded-[28px] bg-white p-6 shadow-float ring-1 ring-black/[0.05] sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full opacity-25 blur-3xl" style={{ background: accent }} />
        <div className="pointer-events-none absolute -bottom-40 left-1/3 h-72 w-72 rounded-full bg-brand-teal opacity-[0.12] blur-3xl" />
        <div className="relative flex flex-wrap items-start gap-5">
          <span className="grid h-[76px] w-[76px] shrink-0 place-items-center overflow-hidden rounded-[22px] bg-white shadow-card ring-1 ring-black/[0.06]">
            {k?.logoInfo?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={k.logoInfo.url} alt="" className="h-[80%] w-[80%] object-contain" />
            ) : (
              <span className="grid h-full w-full place-items-center text-[30px] font-semibold text-white" style={{ background: accent }}>
                {b.name.slice(0, 1).toUpperCase()}
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-muted">Какво AI знае за</div>
            <h1 className="text-[32px] font-semibold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[40px]">{b.name}</h1>
            <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
              {host && (
                <a href={b.websiteUrl} target="_blank" rel="noreferrer" className="press inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1 font-medium text-ink-2 hover:text-primary">
                  <IconGlobe size={14} /> {host}
                </a>
              )}
              {[k?.industry, k?.city].filter(Boolean).map((t) => (
                <span key={t} className="rounded-full bg-canvas px-3 py-1 font-medium text-ink-2">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">
            <PlanRunner businessId={b.id} steps={["learn"]} label={a ? "Научи наново" : "Научи бизнеса"} />
            <div className="flex items-center gap-2 text-[12px] text-subtle">
              {b.analysisStatus === "running" && <Badge tone="blue">учи в момента</Badge>}
              {b.analysisStatus === "failed" && <Badge tone="red">грешка</Badge>}
              {b.analyzedAt && <span>обновено {fmtDate(b.analyzedAt, b.timezone)}</span>}
            </div>
          </div>
        </div>

        {b.analysisStatus === "failed" && b.analysisError && <p className="relative mt-4 text-sm text-danger">{b.analysisError}</p>}
        {a?.summary && <p className="relative mt-6 max-w-3xl text-[16px] leading-relaxed text-ink-2">{a.summary}</p>}

        {k && (
          <div className="relative mt-6 flex flex-wrap items-center gap-2.5">
            {(
              [
                ["Акцент", k.palette.accent],
                ["Основен", k.palette.primary],
                ["Тъмен", k.palette.dark],
                ["Светъл", k.palette.light],
              ] as const
            )
              .filter(([, c]) => c)
              .map(([label, c]) => (
                <span key={label} className="inline-flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-[12px] shadow-card ring-1 ring-black/[0.05]">
                  <span className="h-6 w-6 rounded-full ring-1 ring-black/10" style={{ background: c }} />
                  <span className="font-medium text-ink-2">{label}</span>
                  <span className="font-mono text-subtle">{c}</span>
                </span>
              ))}
          </div>
        )}

        {a && (
          <div className="relative mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {stats.map((st) => (
              <a key={st.id} href={`#${st.id}`} className="lift press group relative overflow-hidden rounded-[20px] p-4 ring-1 ring-black/[0.04]" style={{ background: TONES[st.tone].bg }}>
                <span className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-30 blur-xl transition-opacity duration-500 group-hover:opacity-60" style={{ background: TONES[st.tone].grad }} />
                <div className="relative text-[34px] font-semibold leading-none tracking-[-0.04em]" style={{ color: TONES[st.tone].fg }}>
                  <CountUp value={st.value} />
                </div>
                <div className="relative mt-1.5 text-[13px] font-medium text-ink-2">{st.label}</div>
              </a>
            ))}
          </div>
        )}
      </section>

      {/* ---------------- jump to a part ---------------- */}
      <nav className="sticky top-0 z-20 -mx-1 mb-5 flex gap-2 overflow-x-auto bg-canvas/85 px-1 py-2.5 backdrop-blur-xl [scrollbar-width:none]">
        {nav.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="press shrink-0 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink-2 shadow-card ring-1 ring-black/[0.04] hover:text-primary">
            {label}
          </a>
        ))}
      </nav>

      {!a && !k && (
        <div className="mb-6 rounded-[24px] bg-white p-8 text-center shadow-card ring-1 ring-black/[0.04]">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl" style={{ background: TONES.blue.bg, color: TONES.blue.fg }}>
            <IconSparkles size={26} />
          </div>
          <p className="mx-auto mt-4 max-w-md text-[15px] text-muted">AI още не е научил бизнеса. Натиснете „Научи бизнеса“ горе: чете сайта ви, проучва клиентите и нишата и взима цветовете на бранда.</p>
        </div>
      )}

      {/* ---------------- what AI learned ---------------- */}
      <div className="columns-1 gap-5 lg:columns-2">
        {a && (
          <Block id="clients" tone="blue" icon={<IconUsers size={20} />} title="Кои са клиентите" hint="За тях AI пише всеки пост" count={a.audience.length}>
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              {a.audience.map((s, i) => {
                const t = TONES[ROTATE[i % ROTATE.length]];
                return (
                  <li key={s.segment} className="flex gap-3 rounded-2xl bg-canvas/70 p-3.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[14px] font-semibold text-white" style={{ background: t.grad }}>
                      {initials(s.segment)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold leading-snug text-ink">{s.segment}</div>
                      <p className="mt-0.5 line-clamp-3 text-[13.5px] leading-relaxed text-muted">{s.description}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Block>
        )}

        {a?.tone && (
          <Block id="tone" tone="pink" icon={<IconMessage size={20} />} title="Тон на бранда" hint="Така звучат всички текстове">
            <p className="text-[15px] leading-relaxed text-ink-2">{a.tone}</p>
          </Block>
        )}

        {a && a.problems.length > 0 && (
          <Block id="pains" tone="red" icon={<IconTarget size={20} />} title="Какво ги боли" hint="Постовете отговарят на това" count={a.problems.length}>
            <Shown items={a.problems} max={6}>
              {(p, i) => (
                <li key={p} className="flex gap-3 py-1.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold" style={{ background: TONES.red.bg, color: TONES.red.fg }}>
                    {i + 1}
                  </span>
                  <span className="text-[14px] leading-relaxed text-ink-2">{p}</span>
                </li>
              )}
            </Shown>
          </Block>
        )}

        {a && a.objections.length > 0 && (
          <Block id="objections" tone="amber" icon={<IconBubble size={20} />} title="Защо не купуват и как отговаряме" count={a.objections.length}>
            <Shown items={a.objections} max={4} gap="space-y-3">
              {(o) => (
                <li key={o.objection} className="rounded-2xl bg-canvas/70 p-3.5">
                  <div className="inline-block rounded-xl px-3 py-1.5 text-[13.5px] font-medium" style={{ background: TONES.amber.bg, color: TONES.amber.fg }}>
                    „{o.objection}“
                  </div>
                  <div className="mt-2 flex gap-2 text-[13.5px] leading-relaxed text-ink-2">
                    <span className="mt-0.5 shrink-0 font-semibold" style={{ color: TONES.green.fg }}>
                      →
                    </span>
                    <span className="line-clamp-3">{o.answer}</span>
                  </div>
                </li>
              )}
            </Shown>
          </Block>
        )}

        {a && a.trends.length > 0 && (
          <Block id="trends" tone="violet" icon={<IconBolt size={20} />} title="Трендове в момента" hint="Свежи теми от нишата" count={a.trends.length}>
            <Shown items={a.trends} max={4} gap="space-y-2.5">
              {(t) => (
                <li key={t.trend} className="relative overflow-hidden rounded-2xl bg-canvas/70 p-3.5 pl-5">
                  <span className="absolute inset-y-3 left-0 w-1 rounded-r-full" style={{ background: TONES.violet.grad }} />
                  <div className="text-[14.5px] font-semibold leading-snug text-ink">{t.trend}</div>
                  <p className="mt-0.5 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{t.why}</p>
                  {t.source && (
                    <a href={t.source} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium hover:underline" style={{ color: TONES.violet.fg }}>
                      <IconGlobe size={12} /> {domainOf(t.source)}
                    </a>
                  )}
                </li>
              )}
            </Shown>
          </Block>
        )}

        {k && k.offers.length > 0 && (
          <Block id="offers" tone="green" icon={<IconFolder size={20} />} title="Какво предлагате" hint="Цените се пишат само в евро" count={k.offers.length}>
            <Shown items={k.offers} max={8} gap="grid gap-2 sm:grid-cols-2">
              {(o) => {
                const { name, price } = splitPrice(o);
                return (
                  <li key={o} className="flex items-center gap-2 rounded-xl bg-canvas/70 px-3 py-2.5">
                    <span className="line-clamp-2 min-w-0 flex-1 text-[13.5px] leading-snug text-ink-2">{name}</span>
                    {price && (
                      <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold tabular-nums" style={{ background: TONES.green.bg, color: TONES.green.fg }}>
                        {price}
                      </span>
                    )}
                  </li>
                );
              }}
            </Shown>
          </Block>
        )}

        {k && k.pillars.length > 0 && (
          <Block id="pillars" tone="pink" icon={<IconMegaphone size={20} />} title="Теми на публикациите" hint="Планът се върти около тях">
            <div className="flex flex-wrap gap-2">
              {k.pillars.map((x, i) => {
                const t = TONES[ROTATE[(i + 1) % ROTATE.length]];
                return (
                  <span key={x} className="rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold" style={{ background: t.bg, color: t.fg }}>
                    {x}
                  </span>
                );
              })}
            </div>
            {k.cta && (
              <div className="mt-4 flex items-center gap-2 text-[13px] text-muted">
                Призив в постовете:
                <span className="rounded-full bg-ink px-3 py-1 text-[12.5px] font-semibold text-white">{k.cta}</span>
              </div>
            )}
          </Block>
        )}

        {a && a.contentIdeas.length > 0 && (
          <Block id="ideas" tone="teal" icon={<IconSparkles size={20} />} title="Идеи за публикации" count={a.contentIdeas.length}>
            <Shown items={a.contentIdeas} max={6} gap="space-y-2">
              {(x, i) => (
                <li key={x} className="flex gap-3 rounded-xl bg-canvas/70 p-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[12px] font-bold text-white" style={{ background: TONES.teal.grad }}>
                    {i + 1}
                  </span>
                  <span className="text-[13.5px] leading-relaxed text-ink-2">{x}</span>
                </li>
              )}
            </Shown>
          </Block>
        )}

        {a && a.keywords.length > 0 && (
          <Block id="keywords" tone="blue" icon={<IconMessage size={20} />} title="Ключови думи" count={a.keywords.length}>
            <div className="flex flex-wrap gap-1.5">
              {a.keywords.map((w) => (
                <span key={w} className="rounded-full bg-canvas px-3 py-1 text-[13px] font-medium text-ink-2 ring-1 ring-black/[0.04]">
                  #{w.replace(/\s+/g, "")}
                </span>
              ))}
            </div>
          </Block>
        )}

        {k?.style && (
          <Block id="style" tone="violet" icon={<IconPage size={20} />} title="Как AI рисува снимките" hint="Описание за модела (на английски)">
            <p className="line-clamp-6 text-[13.5px] leading-relaxed text-muted">{k.style}</p>
          </Block>
        )}
      </div>

      {/* ---------------- the logo ---------------- */}
      {k && (
        <section id="logo" className="mb-5 scroll-mt-20 rounded-[24px] bg-white p-6 shadow-card ring-1 ring-black/[0.04]">
          <BlockHead tone="pink" icon={<IconSparkles size={20} />} title="Логото върху визиите" hint="Взима се от хедъра или футъра на сайта, никога favicon-а" />
          <div className="grid gap-6 md:grid-cols-[minmax(0,340px)_1fr]">
            <div className="grid grid-cols-2 gap-3">
              {(await logoPreviews(k.logoInfo)).map((p) => (
                <div key={p.label} className="text-center">
                  <div className={`grid aspect-[4/3] place-items-center rounded-2xl p-4 ring-1 ring-black/[0.06] ${p.bg}`}>
                    {k.logoInfo?.url ? (
                      <span className={`grid max-h-full max-w-full place-items-center ${p.plate ? `rounded-xl p-2.5 shadow-card ${p.plate === "light" ? "bg-white" : "bg-[#121318] ring-1 ring-white/15"}` : ""}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={k.logoInfo.url} alt="Лого" className="max-h-[88px] max-w-full object-contain" style={p.filter ? { filter: p.filter } : undefined} />
                      </span>
                    ) : (
                      <span className="text-xs text-subtle">няма лого</span>
                    )}
                  </div>
                  <div className="mt-1.5 text-xs text-subtle">{p.label}</div>
                </div>
              ))}
            </div>
            <div className="space-y-4 text-sm">
              <p className="text-muted">
                {k.logoInfo?.url
                  ? `Оригиналното лого стои горе на всяка визия и винаги се чете: системата проверява фона точно под него. Ако се слива, сменя тона на визията${k.logoInfo.single ? ", показва логото в бяло или черно" : ""} или го слага на светла или тъмна плочка.`
                  : "AI не намери лого на сайта. Качете го като PNG, SVG или WebP (най-добре с прозрачен фон)."}
              </p>
              <ActionForm action={uploadLogo} submit="Качи лого" pendingText="Чистя логото…" buttonClass={btnGhostCls} className="space-y-3">
                <input type="hidden" name="businessId" value={b.id} />
                <input type="file" name="logo" accept="image/png,image/svg+xml,image/webp,image/jpeg" className="block w-full text-sm text-ink-2 file:mr-3 file:rounded-full file:border-0 file:bg-canvas file:px-4 file:py-2 file:text-sm file:font-medium file:text-ink" />
              </ActionForm>
              <div className="flex flex-wrap gap-3">
                <ActionForm action={findLogoOnSite} submit="Намери логото от сайта" pendingText="Търся…" buttonClass={btnGhostCls}>
                  <input type="hidden" name="businessId" value={b.id} />
                </ActionForm>
                <ActionForm action={redrawAllVisuals} submit="Обнови визиите с логото" pendingText="Пречертавам (до 4 минути)…" buttonClass={btnGhostCls}>
                  <input type="hidden" name="businessId" value={b.id} />
                </ActionForm>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ---------------- the business's details ---------------- */}
      <section id="settings" className="scroll-mt-20 rounded-[24px] bg-white p-6 shadow-card ring-1 ring-black/[0.04]">
        <BlockHead tone="blue" icon={<IconPage size={20} />} title="Данни на бизнеса" hint={[k?.phone, k?.email].filter(Boolean).join(" · ") || undefined} />
        <ActionForm action={updateBusiness} submit="Запази" buttonClass={btnGhostCls} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="businessId" value={b.id} />
          <Field label="Име">
            <input name="name" defaultValue={b.name} className={inputCls} />
          </Field>
          <Field label="Сайт">
            <input name="websiteUrl" defaultValue={b.websiteUrl} className={inputCls} />
          </Field>
          <Field label="Език на постовете">
            <input name="language" defaultValue={b.language} className={inputCls} placeholder="bg" />
          </Field>
          <Field label="Часова зона">
            <input name="timezone" defaultValue={b.timezone} className={inputCls} placeholder="Europe/Sofia" />
          </Field>
        </ActionForm>
      </section>
    </>
  );
}

function BlockHead({ tone, icon, title, hint, count }: { tone: Tone; icon: ReactNode; title: string; hint?: string; count?: number }) {
  const t = TONES[tone];
  return (
    <header className="mb-4 flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white shadow-card" style={{ background: t.grad }}>
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-[17px] font-semibold leading-tight tracking-tight text-ink">{title}</h2>
        {hint && <p className="mt-0.5 text-[13px] text-muted">{hint}</p>}
      </div>
      {count != null && (
        <span className="ml-auto shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold tabular-nums" style={{ background: t.bg, color: t.fg }}>
          {count}
        </span>
      )}
    </header>
  );
}

function Block({ id, children, ...head }: { id: string; tone: Tone; icon: ReactNode; title: string; hint?: string; count?: number; children: ReactNode }) {
  return (
    <section id={id} className="mb-5 animate-fade-up break-inside-avoid scroll-mt-20 rounded-[24px] bg-white p-6 shadow-card ring-1 ring-black/[0.04]">
      <BlockHead {...head} />
      {children}
    </section>
  );
}

/** The first items, and the rest one click away. */
function Shown<T>({ items, max, gap = "", children }: { items: T[]; max: number; gap?: string; children: (item: T, i: number) => ReactNode }) {
  const first = items.slice(0, max);
  const rest = items.slice(max);
  return (
    <>
      <ul className={gap}>{first.map((x, i) => children(x, i))}</ul>
      {rest.length > 0 && (
        <details className="group mt-2">
          <summary className="press inline-flex cursor-pointer list-none items-center gap-1 rounded-full bg-canvas px-3 py-1 text-[12.5px] font-semibold text-ink-2 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Още {rest.length}</span>
            <span className="hidden group-open:inline">По-малко</span>
          </summary>
          <ul className={`mt-2 ${gap}`}>{rest.map((x, i) => children(x, i + max))}</ul>
        </details>
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wide text-subtle">{label}</span>
      {children}
    </label>
  );
}

const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter((w) => /^[A-Za-zА-Яа-яЁё0-9]/.test(w) && w.length > 2)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || s.slice(0, 1).toUpperCase();

function domainOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.slice(0, 40);
  }
}

/** "Ръкавици Titan - €34.00" → the name and "34,00 €". */
function splitPrice(offer: string) {
  const m = offer.match(/^(.*?)[\s–—:-]*(?:€\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*(?:€|евро|EUR))\s*$/i);
  if (!m || !m[1].trim()) return { name: offer, price: "" };
  return { name: m[1].trim().replace(/[\s–—:-]+$/, ""), price: `${(m[2] ?? m[3]).replace(".", ",")} €` };
}

/**
 * How the logo shows on a light and on a dark poster, by the same check the visuals use: as it
 * is, in white or black (a one-colour logo), or on a plate.
 */
async function logoPreviews(info: BrandKit["logoInfo"] | undefined) {
  const bases = [
    { bg: "bg-[repeating-conic-gradient(#f2f2f5_0_25%,#ffffff_0_50%)] bg-[length:18px_18px]", rgb: [255, 255, 255], dark: false, label: "на светло" },
    { bg: "bg-[#111214]", rgb: [17, 18, 20], dark: true, label: "на тъмно" },
  ];
  type Preview = (typeof bases)[number] & { plate: "light" | "dark" | null; filter: string };
  if (!info?.url) return bases.map((p): Preview => ({ ...p, plate: null, filter: "" }));
  if (info.plate || info.kind === "jpeg") return bases.map((p): Preview => ({ ...p, plate: "light", filter: "", label: `${p.label} · на бяла плочка` }));
  const size = info.aspect >= 1 ? { w: 240, h: Math.max(20, Math.round(240 / info.aspect)) } : { w: Math.max(20, Math.round(240 * info.aspect)), h: 240 };
  const px = await logoPixels(info.url, size.w, size.h).catch(() => null);
  if (!px) return bases.map((p): Preview => ({ ...p, plate: null, filter: "" }));
  const edge = outline(px);
  return bases.map((p): Preview => {
    const l = relLum(p.rgb[0], p.rgb[1], p.rgb[2]);
    if (outlineReads(px, edge, () => l) >= READS) return { ...p, plate: null, filter: "" };
    if (info.single) return { ...p, plate: null, filter: p.dark ? "brightness(0) invert(1)" : "brightness(0)", label: `${p.label} · в ${p.dark ? "бяло" : "черно"}` };
    const tone = plateFor(px, edge).tone;
    return { ...p, plate: tone, filter: "", label: `${p.label} · на ${tone === "light" ? "бяла" : "тъмна"} плочка` };
  });
}
