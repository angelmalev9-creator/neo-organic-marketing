"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconArrowRight, IconGlobe } from "@/components/icons";

/** Hero field: paste your site, we remember it and take you to sign-up; the "add business" step is pre-filled. */
export function SiteInput({ size = "lg", dark = false }: { size?: "lg" | "md"; dark?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const lg = size === "lg";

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
      className={`group relative mx-auto flex w-full items-center gap-2 rounded-full bg-white p-1.5 pl-4 ring-1 sm:pl-5 transition-all duration-500 ease-out-expo focus-within:ring-4 ${
        dark ? "ring-black/10 focus-within:ring-primary/25" : "shadow-float ring-black/[0.06] focus-within:ring-primary/20"
      } ${lg ? "max-w-xl" : "max-w-md"}`}
    >
      <IconGlobe size={lg ? 20 : 18} className="shrink-0 text-subtle transition-colors duration-300 group-focus-within:text-primary" />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        inputMode="url"
        autoComplete="url"
        placeholder="вашият-сайт.bg"
        aria-label="Адрес на сайта ви"
        className={`min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-subtle ${lg ? "py-3 text-[17px]" : "py-2.5 text-[16px]"}`}
      />
      <button
        disabled={busy}
        className={`press group/btn inline-flex shrink-0 items-center gap-2 rounded-full bg-primary font-medium text-white shadow-[0_8px_24px_-10px_rgb(0_113_227/0.9)] hover:bg-primary-hover disabled:opacity-70 ${
          lg ? "px-5 py-3.5 text-[16px] sm:px-6" : "px-4 py-3 text-[15px] sm:px-5"
        }`}
      >
        <span className="max-sm:hidden">Направи моя план</span>
        <span className="sm:hidden">Започни</span>
        <IconArrowRight size={17} className="transition-transform duration-300 group-hover/btn:translate-x-0.5" />
      </button>
    </form>
  );
}
