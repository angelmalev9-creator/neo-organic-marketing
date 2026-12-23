"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { decidePost, deckClosed, updatePlanPost } from "@/app/actions/plan";
import { IconCheck, IconPencil, IconPlay, IconUndo, IconX } from "@/components/icons";
import { btnCls, btnGhostCls } from "@/components/ui";

export type DeckPost = {
  id: string;
  topic: string;
  pillar: string;
  caption: string;
  imageUrl: string;
  videoUrl: string | null;
  at: string;
  /** Its date has passed: approving puts it on the next free day. */
  passed: boolean;
};
type Choice = "approved" | "skipped";
type Decided = { post: DeckPost; choice: Choice; at: string | null };

const AWAY = 110;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Going through the waiting posts one by one: right approves, left takes the post out, with undo and
 * a quick text edit. Every decision is saved the moment it is made, so closing never loses anything.
 */
export function ApproveDeck({
  posts,
  name,
  logoUrl,
  accent,
  timezone,
  waitingVisual,
  openAtStart = false,
  className = btnCls,
}: {
  posts: DeckPost[];
  name: string;
  logoUrl?: string | null;
  accent: string;
  timezone: string;
  /** Posts that wait for their visual and will come to the deck later. */
  waitingVisual: number;
  openAtStart?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (openAtStart && posts.length) setOpen(true);
    // Only when the page opens with ?review=1.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={!posts.length} className={className}>
        Прегледай{posts.length > 1 && ` (${posts.length})`}
      </button>
      {open && <Deck posts={posts} name={name} logoUrl={logoUrl} accent={accent} timezone={timezone} waitingVisual={waitingVisual} onClose={() => setOpen(false)} />}
    </>
  );
}

function Deck({ posts, name, logoUrl, accent, timezone, waitingVisual, onClose }: { posts: DeckPost[]; name: string; logoUrl?: string | null; accent: string; timezone: string; waitingVisual: number; onClose: () => void }) {
  // The posts as they were when the deck opened: the page behind may refresh meanwhile.
  const [queue, setQueue] = useState(posts);
  const [decided, setDecided] = useState<Decided[]>([]);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const box = useRef<HTMLDivElement>(null);

  const total = queue.length + decided.length;
  const top = queue[0];
  const done = !top;

  // Decisions are saved one after another: two posts with a passed date never get the same day.
  const save = useCallback((work: () => Promise<void>) => {
    setSaving((n) => n + 1);
    chain.current = chain.current
      .then(work)
      .catch(() => setError("Няма връзка. Последното решение не се запази."))
      .finally(() => setSaving((n) => n - 1));
  }, []);

  const decide = useCallback(
    (dir: 1 | -1) => {
      if (leaving || editing || !top) return;
      const post = top;
      const choice: Choice = dir > 0 ? "approved" : "skipped";
      setError("");
      setLeaving(dir);
      if (dir > 0) navigator.vibrate?.(12);
      window.setTimeout(() => {
        setLeaving(0);
        setDx(0);
        setQueue((q) => q.filter((p) => p.id !== post.id));
        setDecided((d) => [...d, { post, choice, at: null }]);
        save(async () => {
          const back = (text: string) => {
            setError(text);
            setDecided((d) => d.filter((x) => x.post.id !== post.id));
            setQueue((q) => (q.some((p) => p.id === post.id) ? q : [...q, post]));
          };
          try {
            const r = await decidePost(post.id, choice);
            if (!r.ok) back(`„${post.topic}“: ${r.error}`);
            else setDecided((d) => d.map((x) => (x.post.id === post.id ? { ...x, at: r.at } : x)));
          } catch {
            back("Няма връзка. Публикацията се върна в края на тестето.");
          }
        });
      }, 300);
    },
    [leaving, editing, top, save],
  );

  const undo = useCallback(() => {
    const last = decided[decided.length - 1];
    if (!last || leaving || editing) return;
    setError("");
    setDecided((d) => d.slice(0, -1));
    // An approved post with a passed date already has its new day.
    const post = last.at ? { ...last.post, at: last.at, passed: false } : last.post;
    setQueue((q) => [post, ...q.filter((p) => p.id !== post.id)]);
    save(async () => {
      const r = await decidePost(last.post.id, "draft");
      if (!r.ok) setError(r.error);
    });
  }, [decided, leaving, editing, save]);

  const close = useCallback(() => {
    onClose();
    // The page behind shows the decisions once the last one is saved.
    void chain.current.then(() => deckClosed()).catch(() => {});
  }, [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editing) {
        if (e.key === "Escape") setEditing(false);
        return;
      }
      if (e.key === "ArrowRight") decide(1);
      else if (e.key === "ArrowLeft") decide(-1);
      else if (e.key === "Backspace" || e.key.toLowerCase() === "z") undo();
      else if (e.key === "Escape") close();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [decide, undo, close, editing]);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  const onDown = (e: PointerEvent) => {
    if (leaving || editing || (e.target as HTMLElement).closest("button,a")) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (start.current?.id === e.pointerId) setDx(e.clientX - start.current.x);
  };
  const onUp = (e: PointerEvent) => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    if (e.type !== "pointercancel" && Math.abs(dx) > AWAY) decide(dx > 0 ? 1 : -1);
    else setDx(0);
  };

  const yes = leaving === 1 ? 1 : Math.max(0, Math.min(1, dx / AWAY));
  const no = leaving === -1 ? 1 : Math.max(0, Math.min(1, -dx / AWAY));

  return createPortal(
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Преглед на публикациите" className="fixed inset-0 z-[80] flex h-[100dvh] flex-col overflow-hidden bg-canvas text-ink outline-none">
      <div className="mx-auto flex w-full max-w-2xl items-center gap-4 px-4 pt-[max(14px,env(safe-area-inset-top))]">
        <button type="button" onClick={close} aria-label="Затвори" className="press -ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-[10px] text-ink hover:bg-black/[0.05]">
          <IconX size={22} />
        </button>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/[0.09]" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={decided.length}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out-expo" style={{ width: `${total ? (decided.length / total) * 100 : 100}%` }} />
        </div>
        <span className="shrink-0 text-right text-[14px] font-medium tabular-nums text-muted">
          {Math.min(decided.length + 1, total)} от {total}
        </span>
      </div>

      {error && (
        <div role="alert" className="mx-auto mt-2 max-w-[92vw] rounded-[10px] bg-danger-soft px-4 py-2 text-center text-[14px] text-danger">
          {error}
        </div>
      )}

      {done ? (
        <Finish decided={decided} timezone={timezone} waitingVisual={waitingVisual} saving={saving > 0} onClose={close} onUndo={undo} />
      ) : (
        <>
          <div className="relative mx-auto min-h-0 w-full flex-1">
            {queue
              .slice(0, 3)
              .map((p, depth) => ({ p, depth }))
              .reverse()
              .map(({ p, depth }) => {
                const front = depth === 0;
                const x = leaving ? leaving * 640 : dx;
                return (
                  <div
                    key={p.id}
                    onPointerDown={front ? onDown : undefined}
                    onPointerMove={front ? onMove : undefined}
                    onPointerUp={front ? onUp : undefined}
                    onPointerCancel={front ? onUp : undefined}
                    aria-hidden={!front}
                    className={`absolute left-1/2 top-1/2 w-[min(380px,calc(100vw-40px),calc((100dvh-350px)*0.8))] touch-none select-none ${front ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"}`}
                    style={{
                      transform: front ? `translate(calc(-50% + ${x}px), -50%) rotate(${x / 40}deg)` : `translate(-50%, calc(-50% + ${depth * 14}px)) scale(${1 - depth * 0.05})`,
                      transition: dragging && front ? "none" : "transform 340ms cubic-bezier(.2,.8,.2,1), opacity 300ms",
                      opacity: front && leaving ? 0 : 1,
                      zIndex: 10 - depth,
                    }}
                  >
                    <DeckCard p={p} name={name} logoUrl={logoUrl} accent={accent} timezone={timezone} front={front} onEdit={() => setEditing(true)} />
                    {front && (
                      <>
                        <span className="pointer-events-none absolute left-4 top-[72px] rounded-[9px] bg-success px-3.5 py-1.5 text-[17px] font-semibold text-white" style={{ opacity: yes }}>
                          Одобрена
                        </span>
                        <span className="pointer-events-none absolute right-4 top-[72px] rounded-[9px] bg-ink px-3.5 py-1.5 text-[17px] font-semibold text-white" style={{ opacity: no }}>
                          Махни
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
          </div>

          <div className="mx-auto w-full max-w-[420px] px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => decide(-1)} title="Махни (←)" className={`${btnGhostCls} h-[52px] text-[16px]!`}>
                <IconX size={19} /> Махни
              </button>
              <button type="button" onClick={() => decide(1)} title="Одобри (→)" className={`${btnCls} h-[52px] text-[16px]!`}>
                <IconCheck size={19} strokeWidth={2.25} /> Одобри
              </button>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5 text-[14.5px] font-medium text-ink-2">
              <button type="button" onClick={undo} disabled={!decided.length} title="Върни (Z)" className="press flex h-10 items-center justify-center gap-2 rounded-[10px] hover:bg-black/[0.04] disabled:opacity-35">
                <IconUndo size={17} /> Върни
              </button>
              <button type="button" onClick={() => setEditing(true)} className="press flex h-10 items-center justify-center gap-2 rounded-[10px] hover:bg-black/[0.04]">
                <IconPencil size={16} /> Редактирай
              </button>
            </div>
          </div>
        </>
      )}

      {editing && top && (
        <EditSheet
          post={top}
          onClose={() => setEditing(false)}
          onSaved={(caption) => {
            setQueue((q) => q.map((p) => (p.id === top.id ? { ...p, caption } : p)));
            setEditing(false);
          }}
        />
      )}
    </div>,
    document.body,
  );
}

function DeckCard({ p, name, logoUrl, accent, timezone, front, onEdit }: { p: DeckPost; name: string; logoUrl?: string | null; accent: string; timezone: string; front: boolean; onEdit: () => void }) {
  const when = p.passed
    ? "Излиза в първия свободен ден"
    : new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(p.at));
  return (
    <article className="overflow-hidden rounded-[16px] border border-edge bg-white shadow-[0_8px_24px_-12px_rgb(0_0_0/0.25)]">
      <header className="flex items-center gap-2.5 px-3.5 py-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-black/10">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" draggable={false} className="h-[74%] w-[74%] object-contain" />
          ) : (
            <span className="grid h-full w-full place-items-center text-[13px] font-bold text-white" style={{ background: accent }}>
              {name.slice(0, 1).toUpperCase()}
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[13.5px] font-semibold text-ink">{name}</div>
          <div className={`truncate text-[12px] first-letter:uppercase ${p.passed ? "text-warn" : "text-muted"}`}>{when}</div>
        </div>
        {p.videoUrl && (
          <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-muted">
            <IconPlay size={11} /> Видео
          </span>
        )}
      </header>
      <div className="relative aspect-[4/5] bg-[#101012]">
        {p.videoUrl && front ? (
          <video key={p.videoUrl} src={p.videoUrl} poster={p.imageUrl} autoPlay muted loop playsInline className="h-full w-full object-contain" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imageUrl} alt={front ? p.topic : ""} draggable={false} className={`h-full w-full ${p.videoUrl ? "object-contain" : "object-cover"}`} />
        )}
      </div>
      <button type="button" onClick={onEdit} tabIndex={front ? 0 : -1} className="block w-full px-4 pb-4 pt-3 text-left">
        <span className="line-clamp-3 min-h-[3.9em] text-[14px] leading-[1.35] text-ink">{p.caption}</span>
      </button>
    </article>
  );
}

function EditSheet({ post, onClose, onSaved }: { post: DeckPost; onClose: () => void; onSaved: (caption: string) => void }) {
  const [text, setText] = useState(post.caption);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("id", post.id);
      form.set("caption", text);
      const r = await updatePlanPost(undefined, form);
      if (r?.error) setError(r.error);
      else onSaved(text.trim());
    } catch {
      setError("Няма връзка. Опитайте пак.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="absolute inset-0 z-20 flex items-end justify-center bg-black/35 sm:items-center" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-lg rounded-t-[18px] bg-white p-4 pb-[max(16px,env(safe-area-inset-bottom))] sm:rounded-[16px] sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="truncate text-[17px] font-semibold tracking-tight">{post.topic || "Текст"}</h2>
          <Link href={`/dashboard/plan/${post.id}`} className="shrink-0 text-[14.5px] font-medium text-primary-ink">
            Смени и визията
          </Link>
        </div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} autoFocus rows={9} maxLength={2200} className="w-full resize-none rounded-[10px] border border-line-strong bg-white p-3.5 text-[16px] leading-relaxed text-ink outline-none focus:border-primary focus:ring-3 focus:ring-primary/20" />
        {error && <p className="mt-2 text-sm font-medium text-danger">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhostCls}>
            Отказ
          </button>
          <button type="button" onClick={save} disabled={busy || text.trim().length < 5} className={btnCls}>
            {busy ? "Запазвам…" : "Запази"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Finish({ decided, timezone, waitingVisual, saving, onClose, onUndo }: { decided: Decided[]; timezone: string; waitingVisual: number; saving: boolean; onClose: () => void; onUndo: () => void }) {
  const yes = decided.filter((d) => d.choice === "approved");
  const no = decided.length - yes.length;
  const first = yes
    .map((d) => d.at)
    .filter((a): a is string => !!a)
    .sort()[0];
  const when = first ? new Intl.DateTimeFormat("bg-BG", { timeZone: timezone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(first)) : "";
  const fan = yes.slice(0, 5);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-8 text-center">
      {fan.length > 0 && (
        <div className="relative mb-10 h-[168px] w-full max-w-sm" aria-hidden>
          {fan.map((d, i) => {
            const m = i - (fan.length - 1) / 2;
            return (
              <span key={d.post.id} className="absolute bottom-0 left-1/2" style={{ transform: `translateX(calc(-50% + ${m * 52}px)) translateY(${Math.abs(m) * 6}px) rotate(${m * 4}deg)`, zIndex: 10 - Math.abs(Math.round(m)) }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.post.imageUrl} alt="" className="h-[150px] w-[120px] rounded-[10px] border-[3px] border-white object-cover shadow-[0_6px_18px_-8px_rgb(0_0_0/0.4)]" />
              </span>
            );
          })}
        </div>
      )}
      <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">{yes.length ? "Готово, излизат сами" : "Прегледахте всичко"}</h2>
      <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
        {plural(yes.length, "одобрена публикация", "одобрени публикации")}
        {no > 0 && `, ${plural(no, "махната", "махнати")}`}.{when && ` Първата излиза на: ${when}.`}
      </p>
      {waitingVisual > 0 && (
        <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
          {waitingVisual === 1 ? "Още една чака визия и ще се появи тук." : `Още ${waitingVisual} чакат визия и ще се появят тук.`}
        </p>
      )}
      <div className="mt-7 flex items-center gap-2">
        <button type="button" onClick={onClose} disabled={saving} className={btnCls}>
          {saving ? "Запазвам…" : "Към плана"}
        </button>
        {decided.length > 0 && (
          <button type="button" onClick={onUndo} className={btnGhostCls}>
            Върни последната
          </button>
        )}
      </div>
    </div>
  );
}
