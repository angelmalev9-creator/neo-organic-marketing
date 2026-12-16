"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBroadcast, IconChart, IconFolder, IconHome, IconMail, IconSparkles, IconUsers } from "./icons";

const items = [
  ["/dashboard", "Табло", IconHome],
  ["/dashboard/business", "Бизнес и AI анализ", IconSparkles],
  ["/dashboard/content", "Съдържание", IconFolder],
  ["/dashboard/channels", "Канали", IconBroadcast],
  ["/dashboard/communities", "Форуми и общности", IconUsers],
  ["/dashboard/email", "Имейл бюлетин", IconMail],
  ["/dashboard/stats", "Статистика", IconChart],
] as const;

export function Nav({ variant = "side" }: { variant?: "side" | "bar" }) {
  const path = usePathname();
  const bar = variant === "bar";
  return (
    <nav className={bar ? "mask-fade-x -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" : "flex flex-col gap-0.5"}>
      {items.map(([href, label, Icon]) => {
        const active = href === "/dashboard" ? path === href : path.startsWith(href);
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
              className={`shrink-0 transition-colors duration-300 ${active ? (bar ? "text-white" : "text-primary") : "text-subtle group-hover:text-ink-2"}`}
            />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
