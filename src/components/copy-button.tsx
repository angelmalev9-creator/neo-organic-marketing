"use client";
import { useState } from "react";
import { btnSmCls } from "./ui";

export function CopyButton({ text, label = "Копирай" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={`${btnSmCls} shrink-0 ${done ? "text-success! ring-success/30!" : ""}`}
    >
      {done ? "Копирано ✓" : label}
    </button>
  );
}
