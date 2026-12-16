import Link from "next/link";
import { count, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireBusiness } from "@/lib/business";
import { createFolder } from "@/app/actions/app";
import { ActionForm } from "@/components/action-form";
import { IconChevron, IconFolder } from "@/components/icons";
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
            <Link
              key={folder.id}
              href={`/dashboard/content/${folder.id}`}
              className="lift press group rounded-[22px] bg-surface p-6 shadow-card ring-1 ring-black/[0.04]"
            >
              <div className="flex items-start justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#e6f0ff] to-[#e9f9ee] text-primary">
                  <IconFolder size={22} />
                </span>
                <IconChevron size={18} className="text-subtle transition-transform duration-300 group-hover:translate-x-0.5" />
              </div>
              <div className="mt-5 text-[17px] font-semibold tracking-tight text-ink">{folder.name}</div>
              <div className="mt-1 flex items-center gap-2 text-[13px] text-muted">
                {items} видеа
                {active > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                    <span className="h-1.5 w-1.5 rounded-full bg-success" /> {active} по график
                  </span>
                )}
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
