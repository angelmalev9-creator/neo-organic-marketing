import { BACK_BODY, BACK_HEAD, BRAND_ORANGE, FRONT_BODY, FRONT_HEAD, MARK_W, PLUS, PLUS_W, WORDMARK } from "./brand-paths";
import { WORDMARK_STACKED } from "./brand-stacked";

// The black parts take the text colour: ink on light pages, white inside `text-white`.
function Mark() {
  return (
    <>
      <g fill="currentColor">
        <circle {...BACK_HEAD} />
        <path d={BACK_BODY} />
      </g>
      <g fill={BRAND_ORANGE}>
        <circle {...FRONT_HEAD} />
        <path d={FRONT_BODY} />
      </g>
      <path d={PLUS} stroke="#fff" strokeWidth={PLUS_W} strokeLinecap="round" fill="none" />
    </>
  );
}

/** The mark alone. `size` is its height. */
export function BrandMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${MARK_W} 100`} width={(size * MARK_W) / 100} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
      <Mark />
    </svg>
  );
}

/** The logo in one line. `size` is its height. */
export function Brand({ size = 34, className = "text-ink" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 445 100" width={size * 4.45} height={size} className={`shrink-0 ${className}`} role="img" aria-label="NEO Social Pro">
      <Mark />
      <path d={WORDMARK} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/** The logo with the name under the mark. `size` is its height. */
export function BrandStacked({ size = 132, className = "text-ink" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="-17 0 145 175" width={(size * 145) / 175} height={size} className={`shrink-0 ${className}`} role="img" aria-label="NEO Social Pro">
      <Mark />
      <path d={WORDMARK_STACKED} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
