import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { PlanResults } from "@/components/plan/plan-results";
import { btnCls, PageHeader, panelCls } from "@/components/ui";
import { requireBusiness } from "@/lib/business";
import { db, schema } from "@/lib/db";

export default async function ResultsPage() {
  const { business: b } = await requireBusiness();
  const posts = await db
    .select({
      id: schema.planPosts.id,
      topic: schema.planPosts.topic,
      caption: schema.planPosts.caption,
      imageUrl: schema.planPosts.imageUrl,
      format: schema.planPosts.format,
      results: schema.planPosts.results,
      publishedAt: schema.planPosts.publishedAt,
    })
    .from(schema.planPosts)
    .where(and(eq(schema.planPosts.businessId, b.id), eq(schema.planPosts.status, "published")))
    .orderBy(desc(schema.planPosts.publishedAt))
    .limit(400);
  return (
    <>
      <PageHeader title="Резултати" />
      {posts.length ? (
        <PlanResults businessId={b.id} timezone={b.timezone} posts={posts} />
      ) : (
        <div className={`${panelCls} px-5 py-10 text-center`}>
          <h2 className="text-[17px] font-semibold text-ink">Още нищо не е публикувано</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-[15px] leading-relaxed text-muted">Щом излезе първата публикация, тук ще виждате харесванията, коментарите и гледанията ѝ.</p>
          <Link href="/dashboard" className={`${btnCls} mt-5`}>
            Към плана
          </Link>
        </div>
      )}
    </>
  );
}
