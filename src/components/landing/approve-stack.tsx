"use client";
import { useRef, useState, type PointerEvent } from "react";
import { FEED, FeedCard } from "@/components/landing/feed";

// The posts to go through: images only, so the stack stays light.
const DECK = FEED.filter((p) => !p.video).slice(0, 6);
const AWAY = 140;

/**
 * Approving the plan, the way it feels: drag a post to the right to approve it, to the left to
 * take it out, or use the buttons. When the stack is empty the month is ready and it starts over.
 */
export function ApproveStack() {
  const [i, setI] = useState(0);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const [tally, setTally] = useState({ yes: 0, no: 0 });
  const start = useRef<{ x: number; id: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const decide = (dir: 1 | -1) => {
    if (leaving || i >= DECK.length) return;
    setLeaving(dir);
    setTally((t) => (dir > 0 ? { ...t, yes: t.yes + 1 } : { ...t, no: t.no + 1 }));
    window.setTimeout(() => {
      setLeaving(0);
      setDx(0);
      setI((n) => n + 1);
    }, 380);
  };
  const restart = () => {
    setI(0);
    setTally({ yes: 0, no: 0 });
  };

  const onDown = (e: PointerEvent) => {
    if (leaving) return;
    start.current = { x: e.clientX, id: e.pointerId };
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (start.current?.id === e.pointerId) setDx(e.clientX - start.current.x);
  };
  const onUp = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    if (dx > AWAY) decide(1);
    else if (dx < -AWAY) decide(-1);
    else setDx(0);
  };

  const done = i >= DECK.length;
  const x = leaving ? leaving * 520 : dx;
  const yes = Math.max(0, Math.min(1, dx / AWAY));
  const no = Math.max(0, Math.min(1, -dx / AWAY));

  return (
    <div className="mx-auto flex max-w-md flex-col items-center">
      <div className="relative h-[548px] w-[280px]">
        {done ? (
          <div className="absolute inset-0 grid animate-pop-in place-items-center rounded-[26px] bg-white text-center shadow-float ring-1 ring-black/[0.06]">
            <div className="px-8">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success text-white shadow-[0_12px_30px_-10px_rgb(26_143_69/0.7)]">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.2 4.2L19 7" />
                </svg>
              </span>
              <div className="mt-5 text-[22px] font-semibold tracking-tight text-ink">Месецът е готов.</div>
              <p className="mt-2 text-[14px] text-muted">
                {tally.yes} одобрени, {tally.no} махнати. Автопилотът публикува всеки в неговия час.
              </p>
              <button onClick={restart} className="press mt-5 rounded-full bg-canvas px-4 py-2 text-[13px] font-semibold text-ink-2 ring-1 ring-black/[0.05]">
                Още веднъж
              </button>
            </div>
          </div>
        ) : (
          DECK.slice(i, i + 3)
            .reverse()
            .map((p, k, arr) => {
              const depth = arr.length - 1 - k; // 0 = top card
              const top = depth === 0;
              return (
                <div
                  key={p.img}
                  onPointerDown={top ? onDown : undefined}
                  onPointerMove={top ? onMove : undefined}
                  onPointerUp={top ? onUp : undefined}
                  onPointerCancel={top ? onUp : undefined}
                  className={`absolute left-1/2 top-0 touch-pan-y select-none ${top ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"}`}
                  style={{
                    transform: top
                      ? `translateX(calc(-50% + ${x}px)) rotate(${x / 18}deg)`
                      : `translateX(-50%) translateY(${depth * 14}px) scale(${1 - depth * 0.05})`,
                    transition: dragging && top ? "none" : "transform 380ms cubic-bezier(.2,.8,.2,1), opacity 380ms",
                    opacity: top && leaving ? 0 : 1,
                    zIndex: 10 - depth,
                  }}
                >
                  <FeedCard p={p} playing={top} className="!w-[280px] h-[515px]" />
                  {top && (
                    <>
                      <span className="pointer-events-none absolute left-5 top-16 rotate-[-12deg] rounded-xl border-[3px] border-success px-3 py-1 text-[20px] font-black uppercase tracking-wide text-success" style={{ opacity: leaving === 1 ? 1 : yes }}>
                        Одобрен
                      </span>
                      <span className="pointer-events-none absolute right-5 top-16 rotate-[12deg] rounded-xl border-[3px] border-danger px-3 py-1 text-[20px] font-black uppercase tracking-wide text-danger" style={{ opacity: leaving === -1 ? 1 : no }}>
                        Махни
                      </span>
                    </>
                  )}
                </div>
              );
            })
        )}
      </div>

      <div className="mt-8 flex items-center gap-3 rounded-full bg-white p-2 shadow-float ring-1 ring-black/[0.06]">
        <button onClick={() => decide(-1)} disabled={done} aria-label="Махни" className="press grid h-12 w-12 place-items-center rounded-full bg-canvas text-ink-2 transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-40">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <span className="px-2 text-center text-[12px] font-medium text-muted tabular-nums">
          {done ? "готово" : `${i + 1} от ${DECK.length} · плъзнете`}
        </span>
        <button onClick={() => decide(1)} disabled={done} aria-label="Одобри" className="press grid h-12 w-12 place-items-center rounded-full bg-success text-white shadow-[0_10px_24px_-10px_rgb(26_143_69/0.8)] disabled:opacity-40">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.2 4.2L19 7" />
          </svg>
        </button>
      </div>
      <p className="mt-4 text-center text-[13px] text-muted">Или одобрете целия месец с един бутон.</p>
    </div>
  );
}
