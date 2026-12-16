"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { checkForum, finishDiscourse, startDiscourse } from "@/app/actions/app";
import { btnGhostCls, btnPrimaryMdCls, inputCls } from "./ui";

/**
 * Connects a forum account: checks what the forum runs on, then (Discourse) opens the forum's
 * own authorization window and takes the one-time key it shows back here.
 */
export function DiscourseConnect({ businessId }: { businessId: string; site?: string; compact?: boolean }) {
  const router = useRouter();
  const [check, checkAction, checking] = useActionState(checkForum, undefined);
  const [start, startAction, starting] = useActionState(startDiscourse, undefined);
  const [finish, finishAction, finishing] = useActionState(finishDiscourse, undefined);
  const [payload, setPayload] = useState("");
  const [clipError, setClipError] = useState("");
  const finishForm = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (start && "url" in start && start.url) window.open(start.url, "forum-auth", "width=560,height=760");
  }, [start]);
  useEffect(() => {
    if (finish?.ok) router.refresh();
  }, [finish, router]);
  // A pasted key is sent at once: one step less.
  useEffect(() => {
    if (payload.replace(/\s/g, "").length > 200) finishForm.current?.requestSubmit();
  }, [payload]);

  async function pasteFromClipboard() {
    setClipError("");
    try {
      setPayload((await navigator.clipboard.readText()).trim());
    } catch {
      setClipError("Браузърът не позволи четене. Поставете кода с Ctrl+V в полето.");
    }
  }

  const site = check?.site ?? "";
  const started = !!(start && "url" in start && start.url);

  if (finish?.ok)
    return <p className="animate-pop-in rounded-2xl bg-success-soft px-4 py-3 text-sm font-medium text-success">{finish.ok}</p>;

  return (
    <div className="space-y-3 text-sm">
      <form action={checkAction} className="flex flex-wrap gap-2">
        <input name="site" defaultValue={site} placeholder="forum.example.com" className={`${inputCls} min-w-0 flex-1`} required />
        <button className={btnGhostCls} disabled={checking}>
          {checking ? "Проверявам…" : "Провери"}
        </button>
      </form>

      {check?.error && <p className="animate-pop-in rounded-2xl bg-warn-soft px-4 py-3 leading-relaxed text-ink-2">{check.error}</p>}

      {check?.discourse && !started && (
        <div className="animate-pop-in rounded-2xl bg-canvas p-4">
          <p className="mb-3 font-medium text-ink">✓ {check.ok}</p>
          <form action={startAction}>
            <input type="hidden" name="businessId" value={businessId} />
            <input type="hidden" name="site" value={site} />
            <button className={btnPrimaryMdCls} disabled={starting}>
              {starting ? "Отварям…" : "Влез във форума и разреши достъпа"}
            </button>
          </form>
          {start?.error && <p className="mt-2 font-medium text-danger">{start.error}</p>}
        </div>
      )}

      {started && (
        <div className="animate-pop-in space-y-3 rounded-2xl bg-canvas p-4">
          <ol className="list-decimal space-y-1 pl-5 text-ink-2">
            <li>В прозореца на форума влезте в профила си и натиснете „Authorize“.</li>
            <li>Форумът показва дълъг код. Копирайте го и натиснете „Постави кода“.</li>
          </ol>
          <form ref={finishForm} action={finishAction} className="space-y-2">
            <textarea name="payload" value={payload} onChange={(e) => setPayload(e.target.value)} rows={3} placeholder="Кодът от форума" className={`${inputCls} bg-white!`} required />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => void pasteFromClipboard()} className={btnPrimaryMdCls} disabled={finishing}>
                {finishing ? "Свързвам…" : "Постави кода"}
              </button>
              <a href={start && "url" in start ? start.url : undefined} target="forum-auth" className={btnGhostCls}>
                Отвори форума пак
              </a>
            </div>
          </form>
          {clipError && <p className="text-xs text-muted">{clipError}</p>}
          {finish?.error && <p className="font-medium text-danger">{finish.error}</p>}
        </div>
      )}
    </div>
  );
}
