"use client";
import { useActionState, useEffect, useState } from "react";
import { finishDiscourse, startDiscourse } from "@/app/actions/app";
import { inputCls } from "./ui";

export function DiscourseConnect({ businessId, site = "", compact = false }: { businessId: string; site?: string; compact?: boolean }) {
  const [open, setOpen] = useState(!compact);
  const [start, startAction, starting] = useActionState(startDiscourse, undefined);
  const [finish, finishAction, finishing] = useActionState(finishDiscourse, undefined);

  useEffect(() => {
    if (start && "url" in start && start.url) window.open(start.url, "_blank", "noopener");
  }, [start]);

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-medium text-black hover:bg-emerald-400">
        Свържи профила
      </button>
    );

  const started = start && "url" in start && start.url;
  return (
    <div className="w-full space-y-3 rounded-xl border border-white/10 bg-black/20 p-4 text-sm">
      <form action={startAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="businessId" value={businessId} />
        <input name="site" defaultValue={site} placeholder="https://forum.example.com" className={`${inputCls} flex-1`} required />
        <button className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-medium text-black disabled:opacity-50" disabled={starting}>
          {starting ? "…" : "1. Отвори форума"}
        </button>
      </form>
      {start?.error && <p className="text-red-400">{start.error}</p>}
      {started && (
        <>
          <p className="text-zinc-400">
            Влезте във форума в новия прозорец и натиснете „Authorize“. Форумът ще покаже дълъг код. Копирайте го тук.
            {" "}
            <a href={start.url} target="_blank" rel="noreferrer" className="text-emerald-400">Отвори пак ↗</a>
          </p>
          <form action={finishAction} className="space-y-2">
            <textarea name="payload" rows={3} placeholder="Поставете кода от форума" className={inputCls} required />
            <input name="categoryId" placeholder="ID на категория (по желание)" className={inputCls} />
            <button className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-medium text-black disabled:opacity-50" disabled={finishing}>
              {finishing ? "Свързване…" : "2. Свържи"}
            </button>
          </form>
          {finish?.error && <p className="text-red-400">{finish.error}</p>}
          {finish?.ok && <p className="text-emerald-400">{finish.ok}</p>}
        </>
      )}
    </div>
  );
}
