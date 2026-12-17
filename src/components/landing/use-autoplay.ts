"use client";
import { useCallback, useEffect, useState, type RefObject } from "react";

/**
 * Plays a muted video while `active` (on screen) and pauses it otherwise. iPhone Safari only
 * autoplays a video that is muted before play() is called, so the attribute and the property
 * are both set first. When the phone refuses anyway (Low Power Mode, data saver), `blocked`
 * turns true so the page can show a moving preview instead; `start` plays the real video on a
 * tap, which every phone allows.
 */
export function useAutoplay(ref: RefObject<HTMLVideoElement | null>, active: boolean) {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.defaultMuted = true;
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    if (!v.dataset.sound) v.muted = true;
    if (!active) {
      v.pause();
      return;
    }
    const p = v.play();
    if (p)
      p.then(() => setBlocked(false)).catch((e: unknown) => {
        if ((e as { name?: string } | null)?.name === "NotAllowedError") setBlocked(true);
      });
  }, [ref, active]);
  const start = useCallback(() => {
    const v = ref.current;
    if (!v) return;
    void v
      .play()
      .then(() => setBlocked(false))
      .catch(() => {});
  }, [ref]);
  return { blocked, start };
}
