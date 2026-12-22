"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBroadcast, IconCalendar, IconSparkles } from "./icons";

// The plan runs itself: the owner checks the plan, what AI knows about the business and the channels.
const items = [
  ["/dashboard", "План", IconCalendar],
  ["/dashboard/business", "AI профил", IconSparkles],
  ["/dashboard/channels", "Канали", IconBroadcast],
] as const;

/** `waiting`: posts that wait for the owner's yes, shown as a number on the plan. */
export function Nav({ variant = "side", waiting = 0 }: { variant?: "side" | "bar" | "tabs"; waiting?: number }) {
  const path = usePathname();
  const bar = variant === "bar";
  if (variant === "tabs")
    return (
      <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="mx-auto flex max-w-md items-stretch justify-around px-2">
          {items.map(([href, label, Icon]) => {
            const active = href === "/dashboard" ? path === href || path.startsWith("/dashboard/plan") : path.startsWith(href);
            return (
              <Link key={href} href={href} className={`press flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${active ? "text-primary-ink" : "text-subtle"}`}>
                <span className="relative">
                  <Icon size={23} />
                  {href === "/dashboard" && waiting > 0 && (
                    <span className="absolute -right-3 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10.5px] font-semibold tabular-nums text-on-primary ring-2 ring-white">{waiting > 99 ? "99+" : waiting}</span>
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
    <nav className={bar ? "mask-fade-x -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" : "flex flex-col gap-0.5"}>
      {items.map(([href, label, Icon]) => {
        const active = href === "/dashboard" ? path === href || path.startsWith("/dashboard/plan") : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={
              bar
                ? `press flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium ${
                    active ? "bg-ink text-white" : "bg-white text-ink-2 ring-1 ring-line"
                  }`
                : `press group flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium ${
                    active ? "bg-white text-ink shadow-card ring-1 ring-black/[0.04]" : "text-ink-2 hover:bg-black/[0.04] hover:text-ink"
                  }`
            }
          >
            <Icon
              size={bar ? 15 : 18}
              className={`shrink-0 transition-colors duration-300 ${active ? (bar ? "text-white" : "text-primary-ink") : "text-subtle group-hover:text-ink-2"}`}
            />
            {label}
            {!bar && href === "/dashboard" && waiting > 0 && (
              <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-semibold tabular-nums text-on-primary">{waiting > 99 ? "99+" : waiting}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
