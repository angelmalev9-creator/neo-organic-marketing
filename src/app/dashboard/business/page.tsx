import { requireBusiness } from "@/lib/business";
import { logoPixels } from "@/lib/design/render";
import { outline, outlineReads, plateFor, READS, relLum } from "@/lib/design/legible";
import type { BrandKit } from "@/lib/db/schema";
import { updateBusiness } from "@/app/actions/app";
import { findLogoOnSite, redrawAllVisuals, uploadLogo } from "@/app/actions/plan";
import { ActionForm } from "@/components/action-form";
import { PlanRunner } from "@/components/plan/plan-runner";
import { IconMessage, IconPage, IconSparkles } from "@/components/icons";
import { Badge, Card, Empty, PageHeader, btnGhostCls, fmtDate, inputCls, IconTitle } from "@/components/ui";

export const maxDuration = 300;

export default async function BusinessPage() {
  const { business: b } = await requireBusiness();
  const a = b.analysis;
  const k = b.brand;

  return (
    <>
      <PageHeader title="Какво AI знае за бизнеса" subtitle="От сайта ви и от нишата: какво предлагате, на кого, с какъв тон и как изглежда брандът. Оттук идват всички публикации и визии." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title={<IconTitle tone="gray" icon={<IconPage size={18} />}>Данни</IconTitle>} className="lg:col-span-1">
          <ActionForm action={updateBusiness} submit="Запази" className="space-y-3" buttonClass={btnGhostCls}>
            <input type="hidden" name="businessId" value={b.id} />
            <input name="name" defaultValue={b.name} className={inputCls} />
            <input name="websiteUrl" defaultValue={b.websiteUrl} className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <input name="language" defaultValue={b.language} className={inputCls} title="Език (bg, en…)" />
              <input name="timezone" defaultValue={b.timezone} className={inputCls} title="Часова зона" />
            </div>
          </ActionForm>
        </Card>
        <Card
          title={<IconTitle tone="blue" icon={<IconSparkles size={18} />}>Клиенти, проблеми и трендове</IconTitle>}
          className="lg:col-span-2"
          actions={
            <div className="flex items-center gap-2 text-xs text-subtle">
              {b.analysisStatus === "running" && <Badge tone="blue">тече</Badge>}
              {b.analysisStatus === "failed" && <Badge tone="red">грешка</Badge>}
              {b.analyzedAt && <span>обновен {fmtDate(b.analyzedAt, b.timezone)}</span>}
            </div>
          }
        >
          <div className="mb-5">
            <PlanRunner businessId={b.id} steps={["learn"]} label={a ? "Научи наново (сайт и трендове)" : "Научи бизнеса"} />
          </div>
          {b.analysisStatus === "failed" && b.analysisError && <p className="mb-4 text-sm text-danger">{b.analysisError}</p>}
          {a ? (
            <div className="space-y-5 text-sm">
              <p className="text-ink-2">{a.summary}</p>
              <Section title="Клиенти">
                <ul className="grid gap-2 sm:grid-cols-2">
                  {a.audience.map((s) => (
                    <li key={s.segment} className="rounded-xl bg-canvas p-3">
                      <div className="font-medium text-ink">{s.segment}</div>
                      <div className="text-muted">{s.description}</div>
                    </li>
                  ))}
                </ul>
              </Section>
              <Section title="Най-чести проблеми">
                <List items={a.problems} />
              </Section>
              <Section title="Защо не купуват и как да отговорим">
                <ul className="space-y-2">
                  {a.objections.map((o) => (
                    <li key={o.objection} className="rounded-xl bg-canvas p-3">
                      <div className="text-warn">„{o.objection}“</div>
                      <div className="text-ink-2">{o.answer}</div>
                    </li>
                  ))}
                </ul>
              </Section>
              <Section title="Трендове в момента">
                <ul className="space-y-2">
                  {a.trends.map((t) => (
                    <li key={t.trend} className="rounded-xl bg-canvas p-3">
                      <div className="font-medium text-ink">{t.trend}</div>
                      <div className="text-muted">{t.why}</div>
                      {t.source && (
                        <a href={t.source} target="_blank" rel="noreferrer" className="text-xs text-primary break-all">
                          {t.source}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </Section>
              <Section title="Ключови думи">
                <div className="flex flex-wrap gap-2">
                  {a.keywords.map((k) => (
                    <Badge key={k}>{k}</Badge>
                  ))}
                </div>
              </Section>
              <Section title="Идеи за съдържание">
                <List items={a.contentIdeas} />
              </Section>
            </div>
          ) : (
            <Empty>AI още не е научил бизнеса. Натиснете „Научи бизнеса“.</Empty>
          )}
        </Card>
      </div>

      {k && (
        <Card title={<IconTitle tone="pink" icon={<IconSparkles size={18} />}>Логото върху визиите</IconTitle>} className="mt-6">
          <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_1fr]">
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
                  : "AI не намери лого на сайта, което да изчисти. Качете го като PNG или SVG (най-добре с прозрачен фон)."}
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
        </Card>
      )}
      {k && (
        <Card title={<IconTitle tone="green" icon={<IconMessage size={18} />}>Бранд кит</IconTitle>} className="mt-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-5 text-sm">
              <Section title="Цветове от сайта">
                <div className="flex flex-wrap gap-3">
                  {[
                    ["Акцент", k.palette.accent],
                    ["Основен", k.palette.primary],
                    ["Тъмен", k.palette.dark],
                    ["Светъл", k.palette.light],
                  ]
                    .filter(([, c]) => c)
                    .map(([label, c]) => (
                      <div key={label} className="flex items-center gap-2">
                        <span className="h-8 w-8 rounded-lg ring-1 ring-black/10" style={{ background: c }} />
                        <span className="text-xs text-muted">
                          {label}
                          <br />
                          <span className="font-mono text-ink-2">{c}</span>
                        </span>
                      </div>
                    ))}
                </div>
              </Section>
              <Section title="Бизнес">
                <p className="text-ink-2">{[k.industry, k.city, k.phone, k.email].filter(Boolean).join(" · ") || "—"}</p>
              </Section>
              {k.offers.length > 0 && (
                <Section title="Какво предлагате">
                  <List items={k.offers} />
                </Section>
              )}
            </div>
            <div className="space-y-5 text-sm">
              {k.pillars.length > 0 && (
                <Section title="Стълбове на съдържанието">
                  <div className="flex flex-wrap gap-2">
                    {k.pillars.map((x) => (
                      <Badge key={x} tone="blue">
                        {x}
                      </Badge>
                    ))}
                  </div>
                </Section>
              )}
              {k.style && (
                <Section title="Визуален стил (за AI снимките)">
                  <p className="text-ink-2">{k.style}</p>
                </Section>
              )}
              {k.cta && (
                <Section title="Призив към действие">
                  <p className="text-ink-2">{k.cta}</p>
                </Section>
              )}
            </div>
          </div>
        </Card>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-subtle">{title}</h3>
      {children}
    </div>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-ink-2">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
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
