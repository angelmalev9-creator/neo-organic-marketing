import { requireUser } from "@/lib/auth";
import { listBusinesses } from "@/lib/business";
import { accessFor } from "@/lib/billing";
import { PLANS } from "@/lib/plans";
import { planSince } from "@/lib/plan-math";
import { cookies } from "next/headers";
import { and, count, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { AccessBanner, AccessChip, type ChipState } from "@/components/billing/access-chip";
import { Nav } from "@/components/nav";
import { IconLogout, IconPlus } from "@/components/icons";
import { selectCls } from "@/components/ui";
import { logout } from "@/app/actions/auth";
import { selectBusiness } from "@/app/actions/app";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const businesses = await listBusinesses(user.id);
  const selected = (await cookies()).get("nom_biz")?.value;
  const current = businesses.find((b) => b.id === selected) ?? businesses[0];
  const initial = (user.email?.[0] ?? "?").toUpperCase();
  // The autopilot only "runs" once some upcoming post is approved; before that it waits for the owner.
  const [approved] = current?.planActive
    ? await db
        .select({ n: count() })
        .from(schema.planPosts)
        .where(and(eq(schema.planPosts.businessId, current.id), eq(schema.planPosts.status, "approved"), gte(schema.planPosts.scheduledAt, new Date())))
    : [{ n: 0 }];
  // Finished posts that wait for a yes: the number on "План".
  const access = current ? await accessFor(current.id) : null;
  const [waiting] = current && access?.allowed
    ? await db
        .select({ n: count() })
        .from(schema.planPosts)
        .where(and(eq(schema.planPosts.businessId, current.id), eq(schema.planPosts.status, "draft"), eq(schema.planPosts.visualStatus, "done"), gte(schema.planPosts.scheduledAt, planSince())))
    : [{ n: 0 }];
  const chip: ChipState | null = access?.visible ? { state: access.state, daysLeft: access.daysLeft, plan: access.plan ? PLANS[access.plan].name : null, test: access.mode === "test" } : null;
  const status = access && !access.allowed ? { dot: "bg-warn", label: "Спрян" } : !current?.planActive ? null : approved.n > 0 ? { dot: "bg-success", label: "Автопилот работи" } : { dot: "bg-warn", label: "Чака одобрение" };

  return (
    <div className="flex min-h-screen bg-canvas">
      <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 flex-col gap-7 px-4 py-6 md:flex">
        <Link href="/dashboard" className="press px-2">
          <Brand />
        </Link>

        {current && (
          <div className="rounded-[20px] bg-white p-3 shadow-card ring-1 ring-black/[0.04]">
            <div className="flex items-center gap-3 p-1">
              <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[14px] ring-1 ring-black/[0.06]" style={{ background: current.brand?.logoInfo?.url ? "#fff" : (current.brand?.accent ?? "#fe5f04") }}>
                {current.brand?.logoInfo?.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={current.brand.logoInfo.url} alt="" className="h-[76%] w-[76%] object-contain" />
                ) : (
                  <span className="text-[17px] font-semibold text-white">{current.name.slice(0, 1).toUpperCase()}</span>
                )}
              </span>
              <div className="min-w-0">
                <div className="truncate text-[15px] font-semibold text-ink">{current.name}</div>
                <div className="flex items-center gap-1.5 truncate text-[12px] text-muted">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${status?.dot ?? "bg-subtle"}`} />
                  {status?.label ?? current.websiteUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                </div>
              </div>
            </div>
          </div>
        )}

        {businesses.length > 1 && (
          <form action={selectBusiness} className="-mt-4 px-1">
            <select name="businessId" defaultValue={current?.id} className={`${selectCls} w-full`}>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <button className="press mt-2 w-full rounded-full bg-white px-2 py-1.5 text-xs font-medium text-ink-2 ring-1 ring-line hover:bg-canvas">Смени бизнеса</button>
          </form>
        )}

        <Nav waiting={waiting.n} />
        <Link href="/dashboard/new" className="press -mt-4 flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium text-subtle hover:bg-black/[0.04] hover:text-ink">
          <IconPlus size={18} /> Нов бизнес
        </Link>

        <div className="mt-auto">{chip && <AccessChip chip={chip} />}</div>
        <div className="-mt-4 flex items-center gap-3 rounded-2xl px-2 py-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-ink ring-1 ring-black/[0.05]">
            {initial}
          </span>
          <div className="min-w-0 flex-1 truncate text-[13px] text-muted">{user.email}</div>
          <form action={logout}>
            <button title="Изход" className="press grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-black/[0.05] hover:text-ink">
              <IconLogout size={17} />
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="glass sticky top-0 z-30 border-b border-line md:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Link href="/dashboard">
              <Brand />
            </Link>
            <div className="flex items-center gap-1.5">
              {chip && <AccessChip chip={chip} small />}
              <form action={logout}>
                <button title="Изход" aria-label="Изход" className="press grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-black/[0.05]">
                  <IconLogout size={18} />
                </button>
              </form>
            </div>
          </div>
        </div>
        <main className="stagger mx-auto max-w-6xl px-4 pb-28 pt-8 md:px-10 md:py-12">
          {chip && <AccessBanner chip={chip} />}
          {children}
        </main>
        <Nav variant="tabs" waiting={waiting.n} />
      </div>
    </div>
  );
}
