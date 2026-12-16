"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { registerUpload } from "@/app/actions/app";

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
      className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${drag ? "border-emerald-400 bg-emerald-500/5" : "border-white/15"}`}
    >
      <input
        ref={input}
        type="file"
        accept="video/*"
        multiple
        hidden
        onChange={(e) => send(Array.from(e.target.files ?? []))}
      />
      <input
        id="dir-input"
        type="file"
        hidden
        webkitdirectory=""
        onChange={(e) => send(Array.from(e.target.files ?? []))}
      />
      <p className="text-zinc-300">Пуснете видеа или цяла папка тук</p>
      <div className="mt-4 flex justify-center gap-2">
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black disabled:opacity-50">
          Избери видеа
        </button>
        <button type="button" disabled={busy} onClick={() => document.getElementById("dir-input")?.click()} className="rounded-lg border border-white/15 px-4 py-2 text-sm text-zinc-200 disabled:opacity-50">
          Избери папка
        </button>
      </div>
      {rows.length > 0 && (
        <ul className="mx-auto mt-5 max-w-lg space-y-2 text-left text-sm">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="flex justify-between text-zinc-300">
                <span className="truncate">{r.name}</span>
                <span className={r.error ? "text-red-400" : r.done ? "text-emerald-400" : "text-zinc-500"}>
                  {r.error ? "грешка" : r.done ? "готово" : `${r.pct}%`}
                </span>
              </div>
              {r.error ? (
                <div className="text-xs text-red-400">{r.error}</div>
              ) : (
                <div className="mt-1 h-1 rounded bg-white/10">
                  <div className="h-1 rounded bg-emerald-400" style={{ width: `${r.pct}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
