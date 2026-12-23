import Link from "next/link";
import type { ReactNode } from "react";
import { BrandStacked } from "./brand";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center bg-canvas px-4 py-10 sm:justify-center sm:py-14">
      <div className="w-full max-w-[400px]">
        <Link href="/" className="mx-auto block w-fit">
          <BrandStacked size={104} />
        </Link>
        <div className="mt-7 rounded-[16px] border border-edge bg-white p-5 sm:p-7">
          <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.025em] text-ink">{title}</h1>
          <p className="mt-1.5 text-[15px] leading-normal text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-5 flex justify-center gap-5 text-[14px] text-muted">
          <Link href="/privacy" className="hover:text-ink">
            Поверителност
          </Link>
          <Link href="/terms" className="hover:text-ink">
            Условия
          </Link>
        </p>
      </div>
    </main>
  );
}
