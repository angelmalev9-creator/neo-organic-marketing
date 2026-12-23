"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { IconArrowRight } from "@/components/icons";
import { TRIAL_DAYS } from "@/lib/trial";

/**
 * Phones: the "try it free" button stays at the bottom of the screen once the hero's button has
 * scrolled away, and steps aside while the prices or the last call to action (with their own buttons) are on screen.
 */
export function StickyTrial() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("hero-cta");
    const own = ["pricing", "final-cta"].map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    if (!hero || typeof IntersectionObserver === "undefined") return;
    const seen = new Map<Element, boolean>([[hero, true]]);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target, e.isIntersecting);
        // Only below the hero (not above it), and not while a section shows its own button.
        const pastHero = !seen.get(hero) && hero.getBoundingClientRect().bottom < 0;
        setShow(pastHero && !own.some((el) => seen.get(el)));
      },
      { threshold: 0 },
    );
    io.observe(hero);
    own.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 transition-all duration-500 ease-out-expo sm:hidden ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
      }`}
    >
      <Link
        href="/register"
        tabIndex={show ? 0 : -1}
        className="press flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-[17px] font-semibold max-[359px]:text-[15px] text-on-primary shadow-[0_14px_34px_-10px_rgb(254_95_4/0.75)] ring-1 ring-white/40 hover:bg-primary-hover"
      >
        Пробвай безплатно {TRIAL_DAYS} дни
        <IconArrowRight size={18} />
      </Link>
    </div>
  );
}
