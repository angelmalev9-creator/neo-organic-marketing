"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  ["/dashboard", "Табло"],
  ["/dashboard/business", "Бизнес и AI анализ"],
  ["/dashboard/content", "Съдържание"],
  ["/dashboard/channels", "Канали"],
  ["/dashboard/communities", "Форуми и общности"],
  ["/dashboard/email", "Имейл бюлетин"],
  ["/dashboard/stats", "Статистика"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {items.map(([href, label]) => {
        const active = href === "/dashboard" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`rounded-lg px-3 py-2 text-sm ${active ? "bg-emerald-500/15 text-emerald-300" : "text-zinc-300 hover:bg-white/5"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
