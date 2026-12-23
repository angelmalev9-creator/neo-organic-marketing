import Link from "next/link";
import { and, count, eq, gte } from "drizzle-orm";
import { cookies } from "next/headers";
import { AccessBanner, AccessChip, type ChipState } from "@/components/billing/access-chip";
import { Brand, BrandMark } from "@/components/brand";
import { BusinessMenu, type MenuBusiness } from "@/components/business-menu";
import { Nav } from "@/components/nav";
import { requireUser } from "@/lib/auth";
import { accessFor } from "@/lib/billing";
import { listBusinesses } from "@/lib/business";
import { db, schema } from "@/lib/db";
import { planSince } from "@/lib/plan-math";
import { PLANS } from "@/lib/plans";

const hostOf = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const businesses = await listBusinesses(user.id);
  const selected = (await cookies()).get("nom_biz")?.value;
  const current = businesses.find((b) => b.id === selected) ?? businesses[0];
  const access = current ? await accessFor(current.id) : null;
  // Finished posts that wait for a yes: the number on "План".
  const [waiting] =
    current && access?.allowed
      ? await db
          .select({ n: count() })
          .from(schema.planPosts)
          .where(and(eq(schema.planPosts.businessId, current.id), eq(schema.planPosts.status, "draft"), eq(schema.planPosts.visualStatus, "done"), gte(schema.planPosts.scheduledAt, planSince())))
      : [{ n: 0 }];
  const chip: ChipState | null = access?.visible ? { state: access.state, daysLeft: access.daysLeft, plan: access.plan ? PLANS[access.plan].name : null, mode: access.mode } : null;
  const menu: MenuBusiness[] = businesses.map((b) => ({ id: b.id, name: b.name, host: hostOf(b.websiteUrl), logoUrl: b.brand?.logoInfo?.url ?? null, accent: b.brand?.accent ?? null }));
  const status = access && !access.allowed ? "Спрян" : current?.planActive ? "Автопилотът работи" : current?.brand ? "На пауза" : null;

  return (
    <div className="min-h-[100dvh] bg-canvas md:flex">
      <aside className="sticky top-0 hidden h-screen w-[256px] shrink-0 flex-col border-r border-edge bg-white px-3 py-5 md:flex">
        <Link href="/dashboard" className="px-2">
          <Brand size={30} />
        </Link>
        {current && (
          <div className="mt-6">
            <BusinessMenu businesses={menu} currentId={current.id} email={user.email} billing={!!chip} status={status} />
          </div>
        )}
        <div className="mt-5">
          <Nav waiting={waiting.n} />
        </div>
        {chip && (
          <div className="mt-auto">
            <AccessChip chip={chip} />
          </div>
        )}
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-edge bg-white pt-[env(safe-area-inset-top)] md:hidden">
          <div className="flex h-14 items-center gap-3 px-4">
            {current ? (
              <>
                <div className="flex min-w-0 flex-1">
                  <BusinessMenu businesses={menu} currentId={current.id} email={user.email} billing={!!chip} bar />
                </div>
                {chip && <AccessChip chip={chip} small />}
              </>
            ) : (
              <Link href="/dashboard" aria-label="NEO Social Pro">
                <BrandMark size={28} />
              </Link>
            )}
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1080px] px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-9">
          {chip && <AccessBanner chip={chip} />}
          {children}
        </main>
        {current && <Nav variant="tabs" waiting={waiting.n} />}
      </div>
    </div>
  );
}
