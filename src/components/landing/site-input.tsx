"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconArrowRight, IconGlobe } from "@/components/icons";
import { TRIAL_DAYS } from "@/lib/trial";

/**
 * Site field with the "try it free" button: the site is remembered and the "add business" step
 * after sign-up is filled in. Phones: the field, then a full-width button under it.
 */
export function SiteInput({ size = "lg", dark = false }: { size?: "lg" | "md"; dark?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const lg = size === "lg";
  const btn = `press group/btn items-center justify-center gap-2 rounded-full bg-primary font-semibold text-on-primary shadow-[0_8px_24px_-10px_rgb(254_95_4/0.9)] hover:bg-primary-hover disabled:opacity-70`;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const raw = value.trim();
        if (raw) {
          const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
          document.cookie = `nom_site=${encodeURIComponent(url.slice(0, 200))}; path=/; max-age=86400; samesite=lax`;
        }
        setBusy(true);
        router.push("/register");
      }}
      className={`mx-auto w-full ${lg ? "max-w-xl" : "max-w-lg"}`}
    >
      <div
        className={`group relative flex w-full items-center gap-2 rounded-full bg-white p-1.5 pl-4 ring-1 transition-all duration-500 ease-out-expo focus-within:ring-4 sm:pl-5 ${
          dark ? "ring-white/20 focus-within:ring-primary/50" : "shadow-float ring-black/[0.06] focus-within:ring-primary/20"
        }`}
      >
        <IconGlobe size={lg ? 20 : 18} className="shrink-0 text-subtle transition-colors duration-300 group-focus-within:text-primary" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="url"
          autoComplete="url"
          placeholder="вашият-сайт.bg"
          aria-label="Адрес на сайта ви"
          className={`min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-subtle ${lg ? "py-3 text-[17px] max-sm:py-2.5" : "py-2.5 text-[16px]"}`}
        />
        <button disabled={busy} className={`${btn} hidden shrink-0 sm:inline-flex ${lg ? "px-6 py-3.5 text-[16px]" : "px-5 py-3 text-[15px]"}`}>
          Пробвай {TRIAL_DAYS} дни безплатно
          <IconArrowRight size={17} className="transition-transform duration-300 group-hover/btn:translate-x-0.5" />
        </button>
      </div>
      <button disabled={busy} className={`${btn} mt-3 flex w-full px-6 py-4 text-[17px] max-[359px]:text-[15px] sm:hidden`}>
        Пробвай безплатно {TRIAL_DAYS} дни
        <IconArrowRight size={18} className="transition-transform duration-300 group-hover/btn:translate-x-0.5" />
      </button>
      <p className={`mt-3 text-[13px] ${dark ? "text-white/60" : "text-muted"}`}>Без карта. Планът ви е готов за минути.</p>
    </form>
  );
}
