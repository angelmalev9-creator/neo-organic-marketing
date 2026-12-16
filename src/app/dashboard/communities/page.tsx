import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { findForumsAction } from "@/app/actions/app";
import { ActionForm } from "@/components/action-form";
import { DiscourseConnect } from "@/components/discourse-connect";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";

export const maxDuration = 300;

const PLATFORM: Record<string, { label: string; tone: "green" | "blue" | "amber" | "zinc" }> = {
  discourse: { label: "Discourse · автоматично", tone: "green" },
  telegram: { label: "Telegram", tone: "blue" },
  reddit: { label: "Reddit", tone: "amber" },
  other: { label: "Друг форум", tone: "zinc" },
};

export default async function CommunitiesPage() {
  const { business } = await requireBusiness();
  const list = await db
    .select()
    .from(schema.forumSuggestions)
    .where(eq(schema.forumSuggestions.businessId, business.id))
    .orderBy(asc(schema.forumSuggestions.createdAt));

  return (
    <>
      <PageHeader
        title="Форуми и общности"
        subtitle="AI намира къде вашите клиенти обсъждат темите от нишата. Регистрирайте се с един клик и свържете профила."
      />
      <Card className="mb-6">
        <ActionForm action={findForumsAction} submit={list.length ? "Търси отново" : "Намери общности"} pendingText="AI търси форуми и групи (1-2 минути)…">
          <input type="hidden" name="businessId" value={business.id} />
        </ActionForm>
        <p className="mt-3 text-xs text-zinc-500">
          Форумите на Discourse се свързват и публикуват автоматично. Telegram групите се свързват през бот в „Канали“. За останалите регистрацията е налична, но публикуване по график там не се поддържа.
        </p>
      </Card>
      {list.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((f) => {
            const p = PLATFORM[f.platform] ?? PLATFORM.other;
            return (
              <Card key={f.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <a href={f.url} target="_blank" rel="noreferrer" className="font-medium text-white hover:text-emerald-300">
                      {f.name}
                    </a>
                    <div className="truncate text-xs text-zinc-500">{f.url}</div>
                  </div>
                  <Badge tone={p.tone}>{p.label}</Badge>
                </div>
                <p className="mt-3 text-sm text-zinc-300">{f.reason}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={f.signupUrl || f.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/5"
                  >
                    Регистрация ↗
                  </a>
                  {f.platform === "discourse" && <DiscourseConnect businessId={business.id} site={f.url} compact />}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Empty>Още няма намерени общности.</Empty>
      )}
    </>
  );
}
