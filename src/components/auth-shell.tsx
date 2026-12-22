import Link from "next/link";
import type { ReactNode } from "react";
import { BrandStacked } from "./brand";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-white px-5 py-16">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 -top-40 h-[560px] w-[560px] animate-drift-a rounded-full bg-[#ffdcc6] opacity-70 blur-[110px]" />
        <div className="absolute -right-40 top-10 h-[520px] w-[520px] animate-drift-b rounded-full bg-[#ececea] opacity-80 blur-[110px]" />
        <div className="absolute bottom-[-20%] left-1/3 h-[440px] w-[440px] animate-drift-c rounded-full bg-[#fff0e6] opacity-60 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-[400px]">
        <div className="animate-fade-up text-center">
          <Link href="/" className="press inline-block">
            <BrandStacked size={128} />
          </Link>
          <h1 className="mt-6 text-[32px] font-semibold tracking-[-0.035em] text-ink">{title}</h1>
          <p className="mt-2 text-[15px] text-muted">{subtitle}</p>
        </div>
        <div
          className="glass mt-8 animate-fade-up rounded-[28px] p-7 shadow-float ring-1 ring-black/[0.05]"
          style={{ animationDelay: "120ms" }}
        >
          {children}
        </div>
        <p className="mt-6 animate-fade-up text-center text-[12px] text-subtle" style={{ animationDelay: "220ms" }}>
          <Link href="/privacy" className="hover:text-ink-2">Поверителност</Link>
          <span className="mx-2">·</span>
          <Link href="/terms" className="hover:text-ink-2">Условия</Link>
        </p>
      </div>
    </main>
  );
}
