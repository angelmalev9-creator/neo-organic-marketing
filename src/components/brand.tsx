export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-[30%] bg-[conic-gradient(from_210deg_at_50%_50%,#30d158,#00c7be,#0a84ff,#30d158)] shadow-[0_6px_16px_-6px_rgb(10_132_255/0.6)]"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="absolute inset-[1.5px] rounded-[28%] bg-gradient-to-b from-white/35 to-transparent" />
      <svg viewBox="0 0 24 24" width={size * 0.56} height={size * 0.56} className="relative text-white" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 18V6l12 12V6" />
      </svg>
    </span>
  );
}

export function Brand({ size = "md" }: { size?: "md" | "lg" }) {
  const lg = size === "lg";
  return (
    <div className={`flex items-center gap-2.5 font-semibold tracking-tight text-ink ${lg ? "text-[22px]" : "text-[15px]"}`}>
      <BrandMark size={lg ? 40 : 30} />
      <span className="whitespace-nowrap leading-none">
        Neo{" "}
        <span className="font-medium text-muted">
          Organic<span className="max-sm:hidden"> Marketing</span>
        </span>
      </span>
    </div>
  );
}
