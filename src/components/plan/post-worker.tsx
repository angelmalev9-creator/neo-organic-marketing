"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const VIDEO_STEPS = ["Пиша сценария", "Рисувам кадрите", "Записвам гласа", "Сглобявам видеото"];
const IMAGE_STEPS = ["Пиша думите на визията", "Рисувам снимката", "Проверявам я", "Подреждам визията"];

/**
 * Makes this post's visual or video while its page is open (it does not wait in the plan's
 * queue) and says what it is doing. A video is made in two calls: scenes and voice, then the film.
 */
export function PostWorker({ businessId, postId, video }: { businessId: string; postId: string; video: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const started = useRef(false);
  const steps = video ? VIDEO_STEPS : IMAGE_STEPS;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let stop = false;
    // The steps move on with time; the real work is one or two requests.
    const t0 = Date.now();
    const timer = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      setStep((cur) => Math.max(cur, video ? (s > 75 ? 2 : s > 18 ? 1 : 0) : s > 45 ? 3 : s > 30 ? 2 : s > 8 ? 1 : 0));
    }, 1000);
    (async () => {
      for (let i = 0; i < 40 && !stop; i++) {
        const r = await fetch("/api/plan/visual", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId, postId }) }).catch(() => null);
        const j = (await r?.json().catch(() => ({}))) as { done?: boolean; stage?: string; error?: string } | undefined;
        if (!r?.ok) {
          setError(j?.error || "Не стана. Опитайте пак с бутона отдолу.");
          router.refresh();
          break;
        }
        if (j?.stage === "assets") {
          setStep(3);
          continue;
        }
        router.refresh();
        if (j?.done) break;
        // Someone else (the plan page or the background job) is making it right now: look again soon.
        await new Promise((ok) => setTimeout(ok, 10_000));
      }
    })().finally(() => clearInterval(timer));
    return () => {
      stop = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      <ul className="space-y-2 text-left">
        {steps.map((s, i) => (
          <li key={s} className={`flex items-center gap-2.5 text-[14px] transition-opacity duration-500 ${i > step ? "opacity-40" : ""}`}>
            {i < step ? (
              <span className="grid h-5 w-5 place-items-center rounded-full bg-success text-white">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.2 4.2L19 7" />
                </svg>
              </span>
            ) : i === step && !error ? (
              <span className="h-5 w-5 animate-spin rounded-full border-[2.5px] border-primary border-t-transparent" />
            ) : (
              <span className="h-5 w-5 rounded-full ring-2 ring-line-strong" />
            )}
            <span className={i === step ? "font-medium text-ink" : "text-ink-2"}>{s}</span>
          </li>
        ))}
      </ul>
      <span className="text-xs text-subtle">{video ? "Видеото отнема 2–4 минути." : "Около минута."}</span>
      {error && <span className="max-w-xs text-center text-xs text-danger">{error}</span>}
    </div>
  );
}
