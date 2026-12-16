import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import {
  applyGeneratedPost,
  applyScheduleToFolder,
  deleteFolder,
  deleteItem,
  generateCaptionAction,
  publishNowAction,
  renameFolder,
  updateItem,
} from "@/app/actions/app";
import { CHANNEL_LABELS, PUBLISH_KINDS } from "@/lib/channel-labels";
import { describeSchedule } from "@/lib/schedule";
import { ActionForm } from "@/components/action-form";
import { ScheduleFields } from "@/components/schedule-fields";
import { Uploader } from "@/components/uploader";
import { StatusBadge } from "@/components/status-badge";
import { Badge, Card, Empty, PageHeader, btnDangerCls, btnGhostCls, fmtDate, fmtNum, inputCls } from "@/components/ui";

export const maxDuration = 300;

export default async function FolderPage({ params }: { params: Promise<{ folderId: string }> }) {
  const { folderId } = await params;
  const { business } = await requireBusiness();
  const [folder] = await db
    .select()
    .from(schema.folders)
    .where(and(eq(schema.folders.id, folderId), eq(schema.folders.businessId, business.id)));
  if (!folder) notFound();

  const [items, conns, posts] = await Promise.all([
    db.select().from(schema.contentItems).where(eq(schema.contentItems.folderId, folder.id)).orderBy(asc(schema.contentItems.createdAt)),
    db
      .select()
      .from(schema.connections)
      .where(and(eq(schema.connections.businessId, business.id), inArray(schema.connections.kind, PUBLISH_KINDS)))
      .orderBy(asc(schema.connections.kind)),
    db.select().from(schema.generatedPosts).where(eq(schema.generatedPosts.businessId, business.id)).orderBy(desc(schema.generatedPosts.createdAt)).limit(30),
  ]);
  const ids = items.map((i) => i.id);
  const [targets, pubs] = ids.length
    ? await Promise.all([
        db.select().from(schema.itemTargets).where(inArray(schema.itemTargets.itemId, ids)),
        db
          .select({ pub: schema.publications, kind: schema.connections.kind, conn: schema.connections.name })
          .from(schema.publications)
          .innerJoin(schema.connections, eq(schema.publications.connectionId, schema.connections.id))
          .where(inArray(schema.publications.itemId, ids))
          .orderBy(desc(schema.publications.createdAt)),
      ])
    : [[], []];

  return (
    <>
      <div className="mb-2 text-sm">
        <Link href="/dashboard/content" className="text-zinc-400 hover:text-white">← Съдържание</Link>
      </div>
      <PageHeader
        title={`📁 ${folder.name}`}
        subtitle={`${items.length} видеа`}
        actions={
          <div className="flex flex-wrap gap-2">
            <form action={renameFolder} className="flex gap-2">
              <input type="hidden" name="folderId" value={folder.id} />
              <input name="name" defaultValue={folder.name} className={`${inputCls} w-48`} />
              <button className={btnGhostCls}>Преименувай</button>
            </form>
            <form action={deleteFolder}>
              <input type="hidden" name="folderId" value={folder.id} />
              <button className={btnDangerCls}>Изтрий папката</button>
            </form>
          </div>
        }
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Uploader folderId={folder.id} blobEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} />
        <Card title="Общ график за цялата папка">
          <ActionForm action={applyScheduleToFolder} submit="Приложи към всички видеа" className="space-y-4">
            <input type="hidden" name="folderId" value={folder.id} />
            <ScheduleFields mode="per_day" perDay={3} intervalHours={3} windowStart={9} windowEnd={22} active />
          </ActionForm>
        </Card>
      </div>

      {conns.length === 0 && (
        <p className="mb-6 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
          Няма свързани канали. <Link href="/dashboard/channels" className="underline">Свържете канал</Link>, за да може видеата да се публикуват.
        </p>
      )}

      {items.length ? (
        <div className="space-y-6">
          {items.map((item) => {
            const t = new Set(targets.filter((x) => x.itemId === item.id).map((x) => x.connectionId));
            const ip = pubs.filter((p) => p.pub.itemId === item.id);
            const views = ip.reduce((s, p) => s + (p.pub.views ?? 0), 0);
            return (
              <Card key={item.id}>
                <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
                  <div className="space-y-3">
                    <video src={item.fileUrl} controls preload="metadata" className="aspect-[9/16] max-h-96 w-full rounded-xl bg-black object-contain" />
                    <div className="flex flex-wrap gap-2 text-xs">
                      {item.active ? <Badge tone="green">по график</Badge> : <Badge>спрян</Badge>}
                      <Badge>{fmtNum(Math.round(item.sizeBytes / 1024 / 1024))} MB</Badge>
                      <Badge tone="blue">{fmtNum(views)} гледания</Badge>
                    </div>
                    {item.active && (
                      <p className="text-xs text-zinc-400">
                        {describeSchedule(item)}. Следващо: <span className="text-white">{fmtDate(item.nextRunAt, business.timezone)}</span>
                      </p>
                    )}
                    <ActionForm action={publishNowAction} submit="Публикувай сега" pendingText="Публикуване…" buttonClass={btnGhostCls}>
                      <input type="hidden" name="itemId" value={item.id} />
                    </ActionForm>
                    <form action={deleteItem}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <button className="text-xs text-zinc-500 hover:text-red-300">Изтрий видеото</button>
                    </form>
                  </div>
                  <div className="space-y-4">
                    <ActionForm action={updateItem} submit="Запази" className="space-y-4">
                      <input type="hidden" name="itemId" value={item.id} />
                      <input name="title" defaultValue={item.title} className={`${inputCls} font-medium`} />
                      <textarea
                        name="caption"
                        defaultValue={item.caption}
                        rows={5}
                        placeholder="Текст към видеото. Ако е празно, AI ще го напише преди публикуване."
                        className={inputCls}
                      />
                      <div>
                        <div className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Къде</div>
                        {conns.length ? (
                          <div className="flex flex-wrap gap-3">
                            {conns.map((c) => (
                              <label key={c.id} className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-1.5 text-sm">
                                <input type="checkbox" name="targets" value={c.id} defaultChecked={t.has(c.id)} />
                                <span className="text-zinc-400">{CHANNEL_LABELS[c.kind]}:</span> {c.name}
                              </label>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-zinc-500">Няма свързани канали.</p>
                        )}
                      </div>
                      <div>
                        <div className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Колко често</div>
                        <ScheduleFields
                          mode={item.scheduleMode}
                          perDay={item.perDay}
                          intervalHours={item.intervalHours}
                          windowStart={item.windowStart}
                          windowEnd={item.windowEnd}
                          active={item.active}
                        />
                      </div>
                    </ActionForm>
                    <div className="flex flex-wrap items-start gap-3 border-t border-white/5 pt-4">
                      <ActionForm action={generateCaptionAction} submit="✨ AI текст" pendingText="Пише…" buttonClass={btnGhostCls}>
                        <input type="hidden" name="itemId" value={item.id} />
                      </ActionForm>
                      {posts.length > 0 && (
                        <form action={applyGeneratedPost} className="flex gap-2">
                          <input type="hidden" name="itemId" value={item.id} />
                          <select name="postId" className="max-w-xs rounded-lg border border-white/10 bg-black/30 px-2 py-2 text-sm">
                            {posts.map((p) => (
                              <option key={p.id} value={p.id}>{p.hook.slice(0, 70)}</option>
                            ))}
                          </select>
                          <button className={btnGhostCls}>Използвай готов пост</button>
                        </form>
                      )}
                    </div>
                    {ip.length > 0 && (
                      <div className="border-t border-white/5 pt-4">
                        <div className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Публикации</div>
                        <ul className="space-y-1 text-sm">
                          {ip.slice(0, 8).map(({ pub, kind, conn }) => (
                            <li key={pub.id} className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-zinc-300">
                                {fmtDate(pub.createdAt, business.timezone)} · {CHANNEL_LABELS[kind]} · {conn}
                              </span>
                              <span className="flex items-center gap-3 text-zinc-400">
                                {pub.views != null && <span>{fmtNum(pub.views)} 👁</span>}
                                {(() => {
                                  const boost = pub.meta?.boost as { error?: string; adId?: string } | undefined;
                                  if (!boost) return null;
                                  return boost.error ? (
                                    <span title={boost.error}><Badge tone="red">промотиране: грешка</Badge></span>
                                  ) : (
                                    <Badge tone="amber">промотирано</Badge>
                                  );
                                })()}
                                <StatusBadge status={pub.status} url={pub.externalUrl} error={pub.error} />
                              </span>
                              {pub.status === "failed" && pub.error && <span className="w-full text-xs text-red-400">{pub.error}</span>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Empty>Папката е празна. Качете видеа отгоре.</Empty>
      )}
    </>
  );
}
