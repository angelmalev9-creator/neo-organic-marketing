"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { registerUpload } from "@/app/actions/app";
import { IconUpload } from "./icons";
import { btnCls, btnGhostCls } from "./ui";

type Row = { name: string; pct: number; error?: string; done?: boolean };

export function Uploader({ folderId, blobEnabled }: { folderId: string; blobEnabled: boolean }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function send(files: File[]) {
    const vids = files.filter((f) => f.type.startsWith("video/"));
    if (!vids.length) return;
    setBusy(true);
    setRows(vids.map((f) => ({ name: f.name, pct: 0 })));
    const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    for (let i = 0; i < vids.length; i++) {
      const f = vids[i];
      try {
        let info: { url: string; pathname: string; contentType: string; size: number };
        if (blobEnabled) {
          const res = await upload(`videos/${folderId}/${f.name}`, f, {
            access: "public",
            handleUploadUrl: "/api/upload",
            clientPayload: folderId,
            multipart: f.size > 50 * 1024 * 1024,
            onUploadProgress: (p) => set(i, { pct: Math.round(p.percentage) }),
          });
          info = { url: res.url, pathname: res.pathname, contentType: res.contentType || f.type, size: f.size };
        } else {
          const fd = new FormData();
          fd.set("file", f);
          const r = await fetch("/api/upload-local", { method: "POST", body: fd });
          if (!r.ok) throw new Error((await r.json()).error ?? "upload failed");
          info = await r.json();
        }
        await registerUpload({ folderId, name: f.name, ...info });
        set(i, { pct: 100, done: true });
      } catch (e) {
        set(i, { error: (e as Error).message });
      }
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        send(Array.from(e.dataTransfer.files));
      }}
      className={`relative overflow-hidden rounded-[22px] border-2 border-dashed p-8 text-center transition-all duration-500 ease-out-expo ${
        drag ? "scale-[1.01] border-primary bg-info-soft" : "border-line-strong bg-surface shadow-card"
      }`}
    >
      <input ref={input} type="file" accept="video/*" multiple hidden onChange={(e) => send(Array.from(e.target.files ?? []))} />
      <input id="dir-input" type="file" hidden webkitdirectory="" onChange={(e) => send(Array.from(e.target.files ?? []))} />
      <span
        className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl transition-all duration-500 ease-out-expo ${
          drag ? "-translate-y-1 bg-primary text-on-primary" : "bg-canvas text-primary"
        }`}
      >
        <IconUpload size={24} />
      </span>
      <p className="mt-4 text-[15px] font-semibold text-ink">Пуснете видеа или цяла папка тук</p>
      <p className="mt-1 text-[13px] text-muted">или изберете от компютъра</p>
      <div className="mt-5 flex justify-center gap-2">
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className={btnCls}>
          Избери видеа
        </button>
        <button type="button" disabled={busy} onClick={() => document.getElementById("dir-input")?.click()} className={btnGhostCls}>
          Избери папка
        </button>
      </div>
      {rows.length > 0 && (
        <ul className="mx-auto mt-6 max-w-lg space-y-3 text-left text-sm">
          {rows.map((r) => (
            <li key={r.name} className="animate-pop-in">
              <div className="flex justify-between gap-3 text-ink-2">
                <span className="truncate">{r.name}</span>
                <span className={`shrink-0 font-medium ${r.error ? "text-danger" : r.done ? "text-success" : "tabular-nums text-subtle"}`}>
                  {r.error ? "грешка" : r.done ? "готово ✓" : `${r.pct}%`}
                </span>
              </div>
              {r.error ? (
                <div className="text-xs text-danger">{r.error}</div>
              ) : (
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/[0.06]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ease-out-expo ${r.done ? "bg-success" : "bg-primary"}`}
                    style={{ width: `${r.pct}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
