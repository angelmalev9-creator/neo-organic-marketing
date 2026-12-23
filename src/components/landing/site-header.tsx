"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Brand } from "@/components/brand";
import { TRIAL_DAYS } from "@/lib/trial";

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ease-out-expo ${
        scrolled ? "glass border-b border-line" : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="press">
          <Brand />
        </Link>
        <nav className="hidden items-center gap-7 whitespace-nowrap text-[13px] text-ink-2 lg:flex">
          <a href="#how" className="transition-colors hover:text-ink">Как работи</a>
          <a href="#plan" className="transition-colors hover:text-ink">Планът</a>
          <a href="#features" className="transition-colors hover:text-ink">Възможности</a>
          <a href="#pricing" className="transition-colors hover:text-ink">Цени</a>
          <a href="#faq" className="transition-colors hover:text-ink">Въпроси</a>
        </nav>
        <div className="flex items-center gap-1.5">
          <Link href="/login" className="press whitespace-nowrap rounded-full max-[359px]:hidden px-3.5 py-1.5 text-[13px] font-medium text-ink-2 hover:bg-black/[0.05] hover:text-ink">
            Вход
          </Link>
          <Link
            href="/register"
            className="press whitespace-nowrap rounded-full bg-primary px-4 py-1.5 text-[13px] font-medium text-on-primary shadow-[0_4px_14px_-6px_rgb(254_95_4/0.7)] hover:bg-primary-hover"
          >
            <span className="sm:hidden">Пробвай</span>
            <span className="hidden sm:inline">Пробвай {TRIAL_DAYS} дни безплатно</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
