"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { btnCls } from "@/components/ui";

type Step = "learn" | "create" | "fill";
const LEARN_STEPS = ["Чета сайта ви", "Проучвам клиентите и нишата", "Взимам цветовете и стила на бранда", "Подреждам какво предлагате"];
const CREATE_STEPS = ["Избирам темите за месеца", "Пиша текстовете в тона на бранда", "Подреждам датите"];
const FILL_STEPS = ["Намирам свободните дни", "Пиша текстовете в тона на бранда", "Подреждам датите"];

/**
 * Runs the long AI steps (learning the business, writing the month) one after the other and
 * shows where it is. The sub-steps advance with time: the real work is one request each.
 */
export function PlanRunner({ businessId, steps, autoStart = false, label = "Започни", compact = false }: { businessId: string; steps: Step[]; autoStart?: boolean; label?: string; compact?: boolean }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState<Step | null>(null);
  const [tick, setTick] = useState(0);
  const started = useRef(false);

  async function run() {
    if (started.current) return;
    started.current = true;
    setRunning(true);
    setError("");
    try {
      for (const step of steps) {
        setCurrent(step);
        setTick(0);
        const fill = step === "fill";
        const r = await fetch(`/api/plan/${fill ? "create" : step}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId, fill }) });
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        if (!r.ok) throw new Error(j.error || `Грешка ${r.status}`);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      started.current = false;
    } finally {
      setRunning(false);
      setCurrent(null);
    }
  }

  useEffect(() => {
    if (autoStart) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const list = current === "create" ? CREATE_STEPS : current === "fill" ? FILL_STEPS : LEARN_STEPS;
  const per = current === "learn" ? 22 : 12;
  const at = Math.min(list.length - 1, Math.floor(tick / per));

  if (running && current) {
    return (
      <div className={compact ? "" : "rounded-2xl bg-canvas p-5"}>
        <ul className="space-y-3">
          {list.map((s, i) => (
            <li key={s} className={`flex items-center gap-3 text-[15px] transition-opacity duration-500 ${i > at ? "opacity-40" : ""}`}>
              {i < at ? (
                <span className="grid h-6 w-6 place-items-center rounded-full bg-success text-white">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
                </span>
              ) : i === at ? (
                <span className="h-6 w-6 animate-spin rounded-full border-[2.5px] border-primary border-t-transparent" />
              ) : (
                <span className="h-6 w-6 rounded-full ring-2 ring-line-strong" />
              )}
              <span className={i === at ? "font-medium text-ink" : "text-ink-2"}>{s}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-subtle">{current === "learn" ? "Обикновено отнема 1–3 минути." : "Около минута."} Можете да оставите страницата отворена.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button className={btnCls} onClick={() => void run()} disabled={running}>
        {label}
      </button>
      {error && <span className="animate-pop-in text-sm font-medium text-danger">{error}</span>}
    </div>
  );
}
