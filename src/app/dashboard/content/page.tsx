import Link from "next/link";
import { count, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { createFolder } from "@/app/actions/app";
import { ActionForm } from "@/components/action-form";
import { Card, Empty, PageHeader, inputCls } from "@/components/ui";

export default async function ContentPage() {
  const { business } = await requireBusiness();
  const folders = await db
    .select({
      folder: schema.folders,
      items: count(schema.contentItems.id),
      active: sql<number>`count(*) filter (where ${schema.contentItems.active})`.mapWith(Number),
    })
    .from(schema.folders)
    .leftJoin(schema.contentItems, eq(schema.contentItems.folderId, schema.folders.id))
    .where(eq(schema.folders.businessId, business.id))
    .groupBy(schema.folders.id)
    .orderBy(desc(schema.folders.createdAt));

  return (
    <>
      <PageHeader title="Съдържание" subtitle="Създайте папка, качете видеата и задайте за всяко колко често да излиза." />
      <Card className="mb-6">
        <ActionForm action={createFolder} submit="Създай папка" className="flex flex-wrap gap-3">
          <input type="hidden" name="businessId" value={business.id} />
          <input name="name" placeholder="Име на папката, напр. „Декември промо“" className={`${inputCls} max-w-md flex-1`} required />
        </ActionForm>
      </Card>
      {folders.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {folders.map(({ folder, items, active }) => (
            <Link key={folder.id} href={`/dashboard/content/${folder.id}`} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 hover:border-emerald-400/40">
              <div className="text-3xl">📁</div>
              <div className="mt-2 font-medium text-white">{folder.name}</div>
              <div className="text-sm text-zinc-400">
                {items} видеа · {active} по график
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty>Няма папки. Създайте първата.</Empty>
      )}
    </>
  );
}
