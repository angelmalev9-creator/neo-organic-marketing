"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { panelCls } from "@/components/ui";

/**
 * While the plan page is open, designs the missing visuals two at a time (the cron does the
 * same in the background) and refreshes the page after each one.
 */
export function VisualWorker({ businessId, pending, total }: { businessId: string; pending: number; total: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const running = useRef(false);

  useEffect(() => {
    if (!pending || running.current) return;
    running.current = true;
    let stop = false;
    const loop = async () => {
      for (let i = 0; i < 60 && !stop; i++) {
        const r = await fetch("/api/plan/visual", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId }) }).catch(() => null);
        const j = (await r?.json().catch(() => ({}))) as { next?: boolean; error?: string } | undefined;
        router.refresh();
        if (!r?.ok) {
          setError(j?.error || "Визията не стана. Ще опитаме пак след малко.");
          if (!j?.next) break;
          await new Promise((ok) => setTimeout(ok, 15_000));
          continue;
        }
        if (!j?.next) break;
      }
    };
    void Promise.all([loop(), new Promise((ok) => setTimeout(ok, 4000)).then(loop)]).finally(() => {
      running.current = false;
    });
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending > 0]);

  if (!pending) return null;
  const done = Math.max(0, total - pending);
  return (
    <section className={`${panelCls} mb-4 p-4`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink">Правим визиите</h2>
        <span className="text-[14px] tabular-nums text-muted">
          {done} от {total}
        </span>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/[0.07]">
        <div className="h-full rounded-full bg-primary transition-[width] duration-700 ease-out-expo" style={{ width: `${Math.max(3, Math.round((done / Math.max(1, total)) * 100))}%` }} />
      </div>
      <p className="mt-2.5 text-[14px] leading-snug text-muted">{error || "Около минута за всяка. Можете да затворите страницата, продължаваме и без нея."}</p>
    </section>
  );
}
