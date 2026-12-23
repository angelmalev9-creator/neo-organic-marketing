"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCalendar, IconChart, IconShare, IconSliders, IconStore } from "./icons";

const ITEMS = [
  { href: "/dashboard", label: "План", Icon: IconCalendar, tab: true },
  { href: "/dashboard/results", label: "Резултати", Icon: IconChart, tab: true },
  { href: "/dashboard/business", label: "Профил", Icon: IconStore, tab: true },
  { href: "/dashboard/channels", label: "Канали", Icon: IconShare, tab: true },
  // On phones the settings open from the plan itself: four tabs stay easy to hit.
  { href: "/dashboard/settings", label: "Настройки", Icon: IconSliders, tab: false },
];

const isActive = (path: string, href: string) => (href === "/dashboard" ? path === href || path.startsWith("/dashboard/plan") : path.startsWith(href));
const short = (n: number) => (n > 99 ? "99+" : String(n));

/** `waiting`: posts that wait for the owner's yes, shown as a number on the plan. */
export function Nav({ variant = "side", waiting = 0 }: { variant?: "side" | "tabs"; waiting?: number }) {
  const path = usePathname();
  if (variant === "tabs")
    return (
      <nav aria-label="Основно меню" className="fixed inset-x-0 bottom-0 z-40 border-t border-edge bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {ITEMS.filter((i) => i.tab).map(({ href, label, Icon }) => {
            const active = isActive(path, href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex h-[58px] flex-col items-center justify-center gap-1 text-[11.5px] ${active ? "font-semibold text-ink" : "font-medium text-muted"}`}>
                <span className="relative">
                  <Icon size={22} className={active ? "text-primary" : ""} />
                  {href === "/dashboard" && waiting > 0 && (
                    <span className="absolute -right-3.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-primary px-1 text-[10.5px] font-bold tabular-nums text-on-primary ring-2 ring-white">{short(waiting)}</span>
                  )}
                </span>
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    );
  return (
    <nav aria-label="Основно меню" className="flex flex-col gap-0.5">
      {ITEMS.map(({ href, label, Icon }) => {
        const active = isActive(path, href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex h-10 items-center gap-3 rounded-[10px] px-3 text-[14.5px] ${active ? "bg-canvas font-semibold text-ink" : "font-medium text-ink-2 hover:bg-canvas/70"}`}>
            <Icon size={19} className={active ? "text-primary" : "text-muted"} />
            {label}
            {href === "/dashboard" && waiting > 0 && <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11.5px] font-bold tabular-nums text-on-primary">{short(waiting)}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
