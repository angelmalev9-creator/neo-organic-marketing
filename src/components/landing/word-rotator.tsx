"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Cycles through words with a soft vertical slide; the box eases to each word's width. */
export function WordRotator({ words, interval = 2200, className = "", index }: { words: string[]; interval?: number; className?: string; index?: number }) {
  const [own, setI] = useState(0);
  // A parent can drive it (to change a picture together with the word).
  const i = index ?? own;
  const [widths, setWidths] = useState<number[]>([]);
  const measure = useRef<HTMLSpanElement>(null);

  useIso(() => {
    const el = measure.current;
    if (!el) return;
    const read = () => setWidths(Array.from(el.children).map((c) => (c as HTMLElement).offsetWidth));
    read();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(read) : null;
    ro?.observe(el);
    document.fonts?.ready.then(read).catch(() => {});
    return () => ro?.disconnect();
  }, [words]);

  useEffect(() => {
    if (index !== undefined) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => window.clearInterval(id);
  }, [words.length, interval, index]);

  const w = widths[i];
  return (
    <span className="relative inline-block">
      {/* hidden measurer */}
      <span ref={measure} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 flex whitespace-nowrap">
        {words.map((word) => (
          <span key={word}>{word}</span>
        ))}
      </span>
      <span
        className="relative inline-block whitespace-nowrap transition-[width] duration-700 ease-out-expo"
        style={{ width: w ? `${w}px` : "auto" }}
      >
        {words.map((word, k) => {
          const d = (k - i + words.length) % words.length;
          const state = d === 0 ? "translate-y-0 opacity-100 blur-none" : d === words.length - 1 ? "-translate-y-[0.6em] opacity-0 blur-[8px]" : "translate-y-[0.6em] opacity-0 blur-[8px]";
          return (
            <span
              key={word}
              aria-hidden={d !== 0}
              className={`absolute left-1/2 top-0 -translate-x-1/2 transition-all duration-700 ease-out-expo ${state} ${className}`}
            >
              {word}
            </span>
          );
        })}
        {/* keeps line box for SSR / no-JS */}
        <span className="invisible">{words[i]}</span>
      </span>
    </span>
  );
}
