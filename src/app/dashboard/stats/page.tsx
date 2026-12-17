import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { refreshStatsAction } from "@/app/actions/app";
import { CHANNEL_LABELS } from "@/lib/channel-labels";
import { IconBroadcast, IconVideo } from "@/components/icons";
import { Card, Empty, PageHeader, Stat, btnGhostCls, fmtNum, IconTitle } from "@/components/ui";

export const maxDuration = 300;

export default async function StatsPage() {
  const { business } = await requireBusiness();
  const published = and(eq(schema.publications.businessId, business.id), eq(schema.publications.status, "published"));
  const agg = {
    posts: sql<number>`count(*)`.mapWith(Number),
    views: sql<number>`coalesce(sum(${schema.publications.views}),0)`.mapWith(Number),
    likes: sql<number>`coalesce(sum(${schema.publications.likes}),0)`.mapWith(Number),
    comments: sql<number>`coalesce(sum(${schema.publications.comments}),0)`.mapWith(Number),
  };
  const [[total], byItem, byChannel] = await Promise.all([
    db.select(agg).from(schema.publications).where(published),
    db
      .select({ id: schema.contentItems.id, title: schema.contentItems.title, folderId: schema.contentItems.folderId, ...agg })
      .from(schema.publications)
      .innerJoin(schema.contentItems, eq(schema.publications.itemId, schema.contentItems.id))
      .where(published)
      .groupBy(schema.contentItems.id)
      .orderBy(desc(sql`coalesce(sum(${schema.publications.views}),0)`)),
    db
      .select({ id: schema.connections.id, kind: schema.connections.kind, name: schema.connections.name, ...agg })
      .from(schema.publications)
      .innerJoin(schema.connections, eq(schema.publications.connectionId, schema.connections.id))
      .where(published)
      .groupBy(schema.connections.id)
      .orderBy(desc(sql`coalesce(sum(${schema.publications.views}),0)`)),
  ]);

  return (
    <>
      <PageHeader
        title="Статистика"
        subtitle="Обновява се автоматично на всеки час."
        actions={
          <form action={refreshStatsAction}>
            <input type="hidden" name="businessId" value={business.id} />
            <button className={btnGhostCls}>Обнови сега</button>
          </form>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Публикации" value={fmtNum(total.posts)} />
        <Stat label="Гледания" value={fmtNum(total.views)} />
        <Stat label="Харесвания" value={fmtNum(total.likes)} />
        <Stat label="Коментари" value={fmtNum(total.comments)} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={<IconTitle tone="blue" icon={<IconVideo size={18} />}>По видео</IconTitle>}>
          {byItem.length ? <Table rows={byItem.map((r) => ({ ...r, key: r.id, name: r.title }))} /> : <Empty>Още няма данни.</Empty>}
        </Card>
        <Card title={<IconTitle tone="green" icon={<IconBroadcast size={18} />}>По канал</IconTitle>}>
          {byChannel.some((r) => CHANNEL_LABELS[r.kind]) ? (
            <Table rows={byChannel.filter((r) => CHANNEL_LABELS[r.kind]).map((r) => ({ ...r, key: r.id, name: `${CHANNEL_LABELS[r.kind]} · ${r.name}` }))} />
          ) : (
            <Empty>Още няма данни.</Empty>
          )}
        </Card>
      </div>
    </>
  );
}

function Table({ rows }: { rows: { key: string; name: string; posts: number; views: number; likes: number; comments: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.views));
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs uppercase tracking-wide text-subtle">
        <tr>
          <th className="py-2 font-medium">Име</th>
          <th className="py-2 text-right font-medium">Публ.</th>
          <th className="py-2 text-right font-medium">Гледания</th>
          <th className="py-2 text-right font-medium">❤</th>
          <th className="py-2 text-right font-medium">💬</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((r) => (
          <tr key={r.key}>
            <td className="py-2 pr-3">
              <div className="truncate text-ink">{r.name}</div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[0.05]">
                <div className="h-full rounded-full bg-gradient-to-r from-[#30d158] via-[#00c7be] to-[#0a84ff]" style={{ width: `${(r.views / max) * 100}%` }} />
              </div>
            </td>
            <td className="py-2 text-right tabular-nums text-muted">{fmtNum(r.posts)}</td>
            <td className="py-2 text-right tabular-nums text-ink">{fmtNum(r.views)}</td>
            <td className="py-2 text-right tabular-nums text-muted">{fmtNum(r.likes)}</td>
            <td className="py-2 text-right tabular-nums text-muted">{fmtNum(r.comments)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
