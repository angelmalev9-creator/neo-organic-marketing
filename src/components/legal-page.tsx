import Link from "next/link";
import { Brand } from "@/components/brand";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="glass sticky top-0 z-40 border-b border-line">
        <div className="mx-auto flex h-14 max-w-3xl items-center px-6">
          <Link href="/" className="press">
            <Brand />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl animate-fade-up px-6 py-16">
        <h1 className="text-[40px] font-semibold leading-tight tracking-[-0.035em] text-ink">{title}</h1>
        <div className="mt-8 space-y-4 text-[17px] leading-relaxed text-ink-2 [&_a]:text-primary-ink [&_a]:underline-offset-2 hover:[&_a]:underline [&_h2]:mt-12 [&_h2]:text-[22px] [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1">
          {children}
        </div>
      </main>
    </div>
  );
}
