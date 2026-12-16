import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { deletePost, generatePostsAction, runAnalysis, updateBusiness } from "@/app/actions/app";
import { ActionForm } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { IconMessage, IconPage, IconSparkles } from "@/components/icons";
import { Badge, Card, Empty, PageHeader, btnGhostCls, fmtDate, inputCls, IconTitle } from "@/components/ui";

export const maxDuration = 300;

export default async function BusinessPage() {
  const { business: b } = await requireBusiness();
  const posts = await db
    .select()
    .from(schema.generatedPosts)
    .where(eq(schema.generatedPosts.businessId, b.id))
    .orderBy(desc(schema.generatedPosts.createdAt))
    .limit(40);
  const a = b.analysis;

  return (
    <>
      <PageHeader title="Бизнес и AI анализ" subtitle="AI проучва сайта ви и какво се случва в нишата в момента." />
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
          title={<IconTitle tone="blue" icon={<IconSparkles size={18} />}>AI анализ</IconTitle>}
          className="lg:col-span-2"
          actions={
            <div className="flex items-center gap-2 text-xs text-subtle">
              {b.analysisStatus === "running" && <Badge tone="blue">тече</Badge>}
              {b.analysisStatus === "failed" && <Badge tone="red">грешка</Badge>}
              {b.analyzedAt && <span>обновен {fmtDate(b.analyzedAt, b.timezone)}</span>}
            </div>
          }
        >
          <ActionForm
            action={runAnalysis}
            submit={a ? "Обнови анализа и трендовете" : "Анализирай сайта"}
            pendingText="AI проучва сайта и нишата (1-3 минути)…"
            className="mb-5"
          >
            <input type="hidden" name="businessId" value={b.id} />
          </ActionForm>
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
            <Empty>Още няма анализ. Натиснете „Анализирай сайта“.</Empty>
          )}
        </Card>
      </div>

      <Card title={<IconTitle tone="green" icon={<IconMessage size={18} />}>Готови постове</IconTitle>} className="mt-6">
        <ActionForm action={generatePostsAction} submit="Генерирай нови постове" pendingText="AI пише постовете…" className="mb-5">
          <input type="hidden" name="businessId" value={b.id} />
          <input type="hidden" name="count" value="8" />
        </ActionForm>
        {posts.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {posts.map((p) => {
              const text = `${p.hook}\n\n${p.body}${p.hashtags ? `\n\n${p.hashtags}` : ""}`;
              return (
                <div key={p.id} className="lift flex flex-col rounded-[20px] bg-canvas p-5 text-sm">
                  {p.angle && <div className="mb-2"><Badge tone="blue">{p.angle}</Badge></div>}
                  <div className="font-medium text-ink">{p.hook}</div>
                  <p className="mt-2 whitespace-pre-line text-ink-2">{p.body}</p>
                  {p.hashtags && <p className="mt-2 text-primary">{p.hashtags}</p>}
                  <div className="mt-3 flex gap-2">
                    <CopyButton text={text} />
                    <form action={deletePost}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="press rounded-full px-3 py-1.5 text-xs font-medium text-subtle hover:bg-danger-soft hover:text-danger">Изтрий</button>
                    </form>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>{a ? "Натиснете „Генерирай нови постове“." : "Постовете се пишат след анализа на сайта."}</Empty>
        )}
      </Card>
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
