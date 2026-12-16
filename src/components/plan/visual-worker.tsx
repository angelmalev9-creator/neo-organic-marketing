"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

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
    <div className="mb-6 overflow-hidden rounded-2xl bg-surface p-5 shadow-card ring-1 ring-black/[0.04]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-5 w-5 animate-spin rounded-full border-[2.5px] border-primary border-t-transparent" />
          <span className="text-[15px] font-medium text-ink">
            AI рисува визиите: {done} от {total}
          </span>
        </div>
        <span className="text-xs text-subtle">Всяка визия отнема около минута</span>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-canvas">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-blue to-brand-teal transition-[width] duration-700 ease-out-expo" style={{ width: `${Math.round((done / Math.max(1, total)) * 100)}%` }} />
      </div>
      {error && <p className="mt-3 text-xs text-warn">{error}</p>}
    </div>
  );
}
