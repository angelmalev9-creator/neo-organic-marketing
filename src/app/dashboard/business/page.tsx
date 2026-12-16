import { requireBusiness } from "@/lib/business";
import { updateBusiness } from "@/app/actions/app";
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
