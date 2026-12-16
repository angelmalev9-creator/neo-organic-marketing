"use client";
import { useActionState, useEffect, useState } from "react";
import { finishDiscourse, startDiscourse } from "@/app/actions/app";
import { btnPrimaryMdCls, btnPrimarySmCls, inputCls } from "./ui";

export function DiscourseConnect({ businessId, site = "", compact = false }: { businessId: string; site?: string; compact?: boolean }) {
  const [open, setOpen] = useState(!compact);
  const [start, startAction, starting] = useActionState(startDiscourse, undefined);
  const [finish, finishAction, finishing] = useActionState(finishDiscourse, undefined);

  useEffect(() => {
    if (start && "url" in start && start.url) window.open(start.url, "_blank", "noopener");
  }, [start]);

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className={btnPrimarySmCls}>
        Свържи профила
      </button>
    );

  const started = start && "url" in start && start.url;
  return (
    <div className="w-full animate-pop-in space-y-3 rounded-2xl bg-canvas p-4 text-sm">
      <form action={startAction} className="flex flex-wrap gap-2">
        <input type="hidden" name="businessId" value={businessId} />
        <input name="site" defaultValue={site} placeholder="https://forum.example.com" className={`${inputCls} flex-1 bg-white!`} required />
        <button className={btnPrimaryMdCls} disabled={starting}>
          {starting ? "…" : "1. Отвори форума"}
        </button>
      </form>
      {start?.error && <p className="font-medium text-danger">{start.error}</p>}
      {started && (
        <>
          <p className="text-muted">
            Влезте във форума в новия прозорец и натиснете „Authorize“. Форумът ще покаже дълъг код. Копирайте го тук.{" "}
            <a href={start.url} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
              Отвори пак ↗
            </a>
          </p>
          <form action={finishAction} className="space-y-2">
            <textarea name="payload" rows={3} placeholder="Поставете кода от форума" className={`${inputCls} bg-white!`} required />
            <input name="categoryId" placeholder="ID на категория (по желание)" className={`${inputCls} bg-white!`} />
            <button className={btnPrimaryMdCls} disabled={finishing}>
              {finishing ? "Свързване…" : "2. Свържи"}
            </button>
          </form>
          {finish?.error && <p className="font-medium text-danger">{finish.error}</p>}
          {finish?.ok && <p className="font-medium text-success">{finish.ok}</p>}
        </>
      )}
    </div>
  );
}
