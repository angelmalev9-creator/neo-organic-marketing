import type { ReactNode } from "react";
import { updateBusiness } from "@/app/actions/app";
import { findLogoOnSite, redrawAllVisuals, uploadLogo } from "@/app/actions/plan";
import { ActionForm } from "@/components/action-form";
import { BusinessMark } from "@/components/business-mark";
import { IconChevron } from "@/components/icons";
import { LanguageSelect, TimezoneSelect } from "@/components/locale-fields";
import { LogoUpload } from "@/components/logo-upload";
import { PlanRunner } from "@/components/plan/plan-runner";
import { btnGhostCls, Card, inputCls, panelCls, Section } from "@/components/ui";
import { requireBusiness } from "@/lib/business";
import type { BrandKit } from "@/lib/db/schema";
import { logoReads, outline, READS, relLum } from "@/lib/design/legible";
import { logoPixels } from "@/lib/design/render";

export const maxDuration = 300;

/** What the posts are written from: the business, its customers and what it offers, its logo and its details. */
export default async function BusinessPage() {
  const { business: b } = await requireBusiness();
  const a = b.analysis;
  const k = b.brand;
  const host = b.websiteUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const updated = b.analyzedAt ? new Intl.DateTimeFormat("bg-BG", { timeZone: b.timezone, day: "numeric", month: "long", year: "numeric" }).format(b.analyzedAt) : "";
  const colours = k ? [...new Set([k.palette.accent, k.palette.primary, k.palette.dark, k.palette.light].filter(Boolean))] : [];
  const known = !!(a || k);

  return (
    <>
      {/* ---------------- who the business is ---------------- */}
      <header className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-4 md:mb-8">
        <BusinessMark name={b.name} logoUrl={k?.logoInfo?.url} accent={k?.accent} size={60} />
        <div className="min-w-0 flex-1 basis-52">
          <h1 className="truncate text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink md:text-[30px]">{b.name}</h1>
          <p className="mt-0.5 text-[15px] leading-snug text-muted">
            {[k?.industry, k?.city].filter(Boolean).join(", ")}
            {host && (
              <a href={b.websiteUrl} target="_blank" rel="noreferrer" className="block w-fit text-ink-2 underline decoration-black/20 underline-offset-2 hover:decoration-black/50">
                {host}
              </a>
            )}
          </p>
        </div>
        {known && (
          <div className="w-full sm:flex sm:w-auto sm:flex-col sm:items-end">
            <PlanRunner businessId={b.id} steps={["learn"]} label="Прочети сайта отново" quiet />
            {updated && <p className="mt-1.5 text-[13.5px] text-muted">Последно на {updated}</p>}
          </div>
        )}
      </header>

      {b.analysisStatus === "failed" && b.analysisError && <p className="mb-5 rounded-[12px] bg-danger-soft px-4 py-3 text-[14.5px] text-danger">{b.analysisError}</p>}
      {!known && (
        <Card className="mb-8">
          <h2 className="text-[17px] font-semibold text-ink">Още не сме прочели сайта</h2>
          <p className="mb-5 mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-muted">Оттам взимаме какво предлагате, на кого и на какви цени, и логото и цветовете за визиите.</p>
          <PlanRunner businessId={b.id} steps={["learn"]} label="Прочети сайта" />
        </Card>
      )}

      <div className="grid items-start gap-x-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          {a?.summary && (
            <Section title="Накратко">
              <div className={`${panelCls} px-4 py-3.5 text-[15.5px] leading-relaxed text-ink-2 sm:px-5`}>{a.summary}</div>
            </Section>
          )}
          {known && (
            <Section title="Какво знаем" hint="По това се пишат публикациите.">
              <div className={`${panelCls} divide-y divide-edge`}>
                {a && a.audience.length > 0 && (
                  <Fold title="Клиенти" preview={a.audience.map((s) => s.segment)}>
                    <Pairs items={a.audience.map((s) => [s.segment, s.description])} />
                  </Fold>
                )}
                {k && k.offers.length > 0 && (
                  <Fold title="Продукти и услуги" preview={k.offers.map((o) => splitPrice(o).name)}>
                    <ul className="divide-y divide-edge">
                      {k.offers.map((o) => {
                        const { name, price } = splitPrice(o);
                        return (
                          <li key={o} className="flex items-baseline justify-between gap-4 py-2 text-[15px] leading-snug">
                            <span className="min-w-0 text-ink-2">{name}</span>
                            {price && <span className="shrink-0 font-medium tabular-nums text-ink">{price}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </Fold>
                )}
                {a && a.problems.length > 0 && (
                  <Fold title="Какво им пречи" preview={a.problems}>
                    <Lines items={a.problems} />
                  </Fold>
                )}
                {a && a.objections.length > 0 && (
                  <Fold title="Възражения и отговори" preview={a.objections.map((o) => o.objection)}>
                    <Pairs items={a.objections.map((o) => [`„${o.objection}“`, o.answer])} />
                  </Fold>
                )}
                {k && k.pillars.length > 0 && (
                  <Fold title="Теми на публикациите" preview={k.pillars}>
                    <Lines items={k.pillars} />
                    {k.cta && (
                      <p className="mt-3 text-[15px] text-muted">
                        Публикациите канят хората с „<span className="text-ink">{k.cta}</span>“.
                      </p>
                    )}
                  </Fold>
                )}
                {a?.tone && (
                  <Fold title="Тон" preview={[a.tone]}>
                    <p className="text-[15px] leading-relaxed text-ink-2">{a.tone}</p>
                  </Fold>
                )}
                {a && a.trends.length > 0 && (
                  <Fold title="Актуално в бранша" preview={a.trends.map((t) => t.trend)}>
                    <ul className="space-y-3">
                      {a.trends.map((t) => (
                        <li key={t.trend} className="text-[15px] leading-relaxed">
                          <span className="font-medium text-ink">{t.trend}</span>
                          <span className="block text-muted">
                            {t.why}{" "}
                            {t.source && (
                              <a href={t.source} target="_blank" rel="noreferrer" className="text-ink-2 underline decoration-black/20 underline-offset-2">
                                {domainOf(t.source)}
                              </a>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Fold>
                )}
                {a && a.contentIdeas.length > 0 && (
                  <Fold title="Идеи за публикации" preview={a.contentIdeas}>
                    <Lines items={a.contentIdeas} />
                  </Fold>
                )}
                {a && a.keywords.length > 0 && (
                  <Fold title="Ключови думи" preview={a.keywords}>
                    <p className="text-[15px] leading-relaxed text-ink-2">{a.keywords.join(", ")}</p>
                  </Fold>
                )}
              </div>
            </Section>
          )}
        </div>

        <div className="min-w-0">
          {/* ---------------- the look of the visuals ---------------- */}
          {k && (
            <Section title="Лого и цветове" className="scroll-mt-20">
              <Card>
                <div className="grid grid-cols-2 gap-2.5">
                  {(await logoPreviews(k.logoInfo)).map((p) => (
                    <figure key={p.label}>
                      <div className={`grid aspect-[4/3] place-items-center overflow-hidden rounded-[10px] border border-edge p-3 ${p.bg}`}>
                        {k.logoInfo?.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.src} alt="Лого" className={`max-h-[72px] max-w-full object-contain ${p.plate ? "rounded-lg bg-white p-2" : ""} ${p.reads === false ? "opacity-50" : ""}`} />
                        ) : (
                          <span className="text-[13.5px] text-subtle">няма лого</span>
                        )}
                      </div>
                      <figcaption className={`mt-1.5 text-[13px] leading-snug ${p.reads === false ? "text-danger" : "text-muted"}`}>{p.label}</figcaption>
                    </figure>
                  ))}
                </div>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  {k.logoInfo?.url ? "Логото не се променя. Фонът на всяка визия се избира така, че то да се чете." : "Не намерихме лого на сайта. Качете го като PNG, SVG или WebP, най-добре с прозрачен фон."}
                </p>
                <div className="mt-3.5 flex flex-wrap items-start gap-2.5">
                  <LogoUpload action={uploadLogo} businessId={b.id} label={k.logoInfo?.url ? "Смени логото" : "Качи лого"} />
                  <ActionForm action={findLogoOnSite} submit="Вземи от сайта" pendingText="Търси се…" buttonClass={btnGhostCls}>
                    <input type="hidden" name="businessId" value={b.id} />
                  </ActionForm>
                </div>
                {k.logoInfo?.url && (
                  <ActionForm action={redrawAllVisuals} submit="Сложи го на готовите визии" pendingText="До 4 минути…" buttonClass="press min-h-10 text-left text-[14.5px] font-medium text-primary-ink disabled:opacity-50" className="mt-1.5">
                    <input type="hidden" name="businessId" value={b.id} />
                  </ActionForm>
                )}
                {colours.length > 0 && (
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-edge pt-3.5 text-[14.5px] text-ink-2">
                    Цветове
                    <span className="flex gap-1.5">
                      {colours.map((c) => (
                        <span key={c} title={c} className="h-7 w-7 rounded-[7px] border border-black/10" style={{ background: c }} />
                      ))}
                    </span>
                  </div>
                )}
              </Card>
            </Section>
          )}

          {/* ---------------- the business's details ---------------- */}
          <Section title="Данни">
            <Card>
              <ActionForm action={updateBusiness} submit="Запази" buttonClass={btnGhostCls} className="space-y-3.5">
                <input type="hidden" name="businessId" value={b.id} />
                <Field label="Име">
                  <input name="name" defaultValue={b.name} className={inputCls} />
                </Field>
                <Field label="Сайт">
                  <input name="websiteUrl" type="url" inputMode="url" autoCapitalize="none" defaultValue={b.websiteUrl} className={inputCls} />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Език">
                    <LanguageSelect value={b.language} />
                  </Field>
                  <Field label="Часова зона">
                    <TimezoneSelect value={b.timezone} />
                  </Field>
                </div>
              </ActionForm>
            </Card>
          </Section>
        </div>
      </div>
    </>
  );
}

/** A row that says what is inside and opens in place. */
function Fold({ title, preview, children }: { title: string; preview: string[]; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-canvas/60 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] font-medium text-ink">{title}</span>
          <span className="block truncate text-[14px] text-muted group-open:hidden">{preview.join(", ")}</span>
        </span>
        {preview.length > 1 && <span className="shrink-0 text-[14px] tabular-nums text-muted">{preview.length}</span>}
        <IconChevron size={18} className="shrink-0 text-subtle transition-transform group-open:rotate-90" />
      </summary>
      <div className="px-4 pb-4 pt-0.5 sm:px-5">{children}</div>
    </details>
  );
}

function Pairs({ items }: { items: [string, string][] }) {
  return (
    <dl className="space-y-3 text-[15px] leading-relaxed">
      {items.map(([t, d]) => (
        <div key={t}>
          <dt className="font-medium text-ink">{t}</dt>
          <dd className="text-muted">{d}</dd>
        </div>
      ))}
    </dl>
  );
}

function Lines({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-2 marker:text-black/25">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-ink-2">{label}</span>
      {children}
    </label>
  );
}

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
 * Whether the logo, as it is, reads on a light and on a dark background. The visuals use only the
 * backgrounds it reads on (the logo itself is never changed).
 */
async function logoPreviews(info: BrandKit["logoInfo"] | undefined) {
  const bases = [
    { bg: "bg-[repeating-conic-gradient(#f4f4f3_0_25%,#ffffff_0_50%)] bg-[length:18px_18px]", rgb: [243, 242, 238], label: "На светъл фон" },
    { bg: "bg-[#111214]", rgb: [16, 16, 20], label: "На тъмен фон" },
  ];
  type Preview = (typeof bases)[number] & { src: string; plate: boolean; reads: boolean | null };
  if (!info?.url) return bases.map((p): Preview => ({ ...p, src: "", plate: false, reads: null }));
  // A logo that could not be separated from its own background keeps it.
  if (info.plate || info.kind === "jpeg") return bases.map((p): Preview => ({ ...p, src: info.url, plate: true, reads: null, label: `${p.label}, със собствен фон` }));
  const size = info.aspect >= 1 ? { w: 320, h: Math.max(24, Math.round(320 / info.aspect)) } : { w: Math.max(24, Math.round(320 * info.aspect)), h: 320 };
  const px = await logoPixels(info.url, size.w, size.h).catch(() => null);
  if (!px) return bases.map((p): Preview => ({ ...p, src: info.url, plate: false, reads: null }));
  const edge = outline(px);
  return bases.map((p): Preview => {
    const reads = logoReads(px, () => relLum(p.rgb[0], p.rgb[1], p.rgb[2]), edge) >= READS;
    return { ...p, src: info.url, plate: false, reads, label: reads ? `${p.label} се чете` : `${p.label} се слива и не се ползва` };
  });
}
