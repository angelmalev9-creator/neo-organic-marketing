"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { btnGhostCls } from "@/components/ui";

/** Asks NEO for a new visual of one post (a different layout and picture). */
export function VisualAgain({ businessId, postId, label = "Нова визия" }: { businessId: string; postId: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go() {
    setBusy(true);
    setError("");
    try {
      // A Reel is made in two calls (scenes and voice, then the video).
      for (let i = 0; i < 3; i++) {
        const r = await fetch("/api/plan/visual", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId, postId, again: i === 0 }) });
        const j = (await r.json().catch(() => ({}))) as { error?: string; stage?: string };
        if (!r.ok) throw new Error(j.error || `Грешка ${r.status}`);
        router.refresh();
        if (j.stage !== "assets") break;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button className={btnGhostCls} onClick={() => void go()} disabled={busy}>
        {busy ? (
          <>
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Прави се, около минута…
          </>
        ) : (
          label
        )}
      </button>
      {error && <span className="text-[14.5px] text-danger">{error}</span>}
    </div>
  );
}
