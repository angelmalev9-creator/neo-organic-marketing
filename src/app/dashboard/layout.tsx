import { requireUser } from "@/lib/auth";
import { listBusinesses } from "@/lib/business";
import { cookies } from "next/headers";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Nav } from "@/components/nav";
import { logout } from "@/app/actions/auth";
import { selectBusiness } from "@/app/actions/app";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const businesses = await listBusinesses(user.id);
  const selected = (await cookies()).get("nom_biz")?.value;
  const current = businesses.find((b) => b.id === selected) ?? businesses[0];
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-white/10 p-5 md:flex">
        <Link href="/dashboard">
          <Brand />
        </Link>
        {businesses.length > 0 && (
          <form action={selectBusiness} className="space-y-2">
            <label className="text-xs uppercase tracking-wide text-zinc-500">Бизнес</label>
            <select
              name="businessId"
              defaultValue={current?.id}
              className="w-full rounded-lg border border-white/10 bg-black/30 px-2 py-2 text-sm text-white"
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button className="flex-1 rounded-lg border border-white/15 px-2 py-1 text-xs text-zinc-300 hover:bg-white/5">Смени</button>
              <Link href="/dashboard/new" className="flex-1 rounded-lg border border-white/15 px-2 py-1 text-center text-xs text-zinc-300 hover:bg-white/5">
                + Нов
              </Link>
            </div>
          </form>
        )}
        <Nav />
        <div className="mt-auto space-y-2 text-sm text-zinc-400">
          <div className="truncate">{user.email}</div>
          <form action={logout}>
            <button className="text-zinc-400 hover:text-white">Изход</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between border-b border-white/10 p-4 md:hidden">
          <Brand />
          <form action={logout}>
            <button className="text-sm text-zinc-400">Изход</button>
          </form>
        </div>
        <div className="border-b border-white/10 p-3 md:hidden">
          <Nav />
        </div>
        <main className="mx-auto max-w-6xl p-6 md:p-10">{children}</main>
      </div>
    </div>
  );
}
