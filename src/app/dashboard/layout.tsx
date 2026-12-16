import { requireUser } from "@/lib/auth";
import { listBusinesses } from "@/lib/business";
import { cookies } from "next/headers";
import Link from "next/link";
import { Brand } from "@/components/brand";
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

  return (
    <div className="flex min-h-screen bg-canvas">
      <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 flex-col gap-7 px-4 py-6 md:flex">
        <Link href="/dashboard" className="press px-2">
          <Brand />
        </Link>

        {businesses.length > 0 && (
          <form action={selectBusiness} className="rounded-2xl bg-white p-3 shadow-card ring-1 ring-black/[0.04]">
            <label className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle">Бизнес</label>
            <select name="businessId" defaultValue={current?.id} className={`${selectCls} mt-1.5 w-full`}>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <div className="mt-2 flex gap-2">
              <button className="press flex-1 rounded-full bg-canvas px-2 py-1.5 text-xs font-medium text-ink-2 hover:bg-black/[0.06]">Смени</button>
              <Link
                href="/dashboard/new"
                className="press flex flex-1 items-center justify-center gap-1 rounded-full bg-canvas px-2 py-1.5 text-xs font-medium text-ink-2 hover:bg-black/[0.06]"
              >
                <IconPlus size={13} /> Нов
              </Link>
            </div>
          </form>
        )}

        <Nav />

        <div className="mt-auto flex items-center gap-3 rounded-2xl px-2 py-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#e9f9ee] to-[#e6f0ff] text-sm font-semibold text-ink ring-1 ring-black/[0.05]">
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
            <form action={logout}>
              <button className="press rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:bg-black/[0.05]">Изход</button>
            </form>
          </div>
          <div className="px-4 pb-3">
            <Nav variant="bar" />
          </div>
        </div>
        <main className="stagger mx-auto max-w-6xl px-4 py-8 md:px-10 md:py-12">{children}</main>
      </div>
    </div>
  );
}
