import type { ReactNode } from "react";

/** A white panel with a hairline edge: the one container of the dashboard. */
export const panelCls = "overflow-hidden rounded-[14px] border border-edge bg-white";

export function Card({ title, actions, children, className = "" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${panelCls} p-4 sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/** The heading over a group of panels, with an optional action on the right. */
export function Section({ title, hint, action, children, className = "" }: { title: ReactNode; hint?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mb-8 ${className}`}>
      <div className="mb-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          {hint && <p className="mt-0.5 text-[14px] text-muted">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4 md:mb-7">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink md:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-[62ch] text-[15px] leading-normal text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}

/** On or off, as a real button inside a form. */
export function Switch({ on, label }: { on: boolean; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className="press relative h-[31px] w-[51px] shrink-0 rounded-full p-[2px] active:scale-100" style={{ background: on ? "var(--color-success)" : "#d6d6d2" }}>
      <span className="block h-[27px] w-[27px] rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.25)] transition-transform duration-200" style={{ transform: on ? "translateX(20px)" : "none" }} />
    </button>
  );
}

export const inputCls =
  "w-full min-h-11 rounded-[10px] border border-line-strong bg-white px-3 py-2 text-[16px] text-ink placeholder:text-subtle outline-none transition-colors focus:border-primary focus:ring-3 focus:ring-primary/20 disabled:bg-canvas disabled:text-muted sm:text-[15px]";
export const selectCls =
  "select-arrow min-h-11 rounded-[10px] border border-line-strong bg-white px-3 py-2 text-[16px] text-ink outline-none transition-colors focus:border-primary focus:ring-3 focus:ring-primary/20 sm:text-[15px]";
export const btnCls =
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] min-h-11 bg-primary px-4 py-2 text-[15px] font-semibold text-on-primary hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50";
export const btnDarkCls =
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] min-h-11 bg-ink px-4 py-2 text-[15px] font-semibold text-white hover:bg-black disabled:pointer-events-none disabled:opacity-50";
export const btnGhostCls =
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] min-h-11 border border-line-strong bg-white px-4 py-2 text-[15px] font-medium text-ink hover:bg-canvas disabled:pointer-events-none disabled:opacity-50";
export const btnDangerCls =
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] min-h-11 border border-danger/30 bg-white px-4 py-2 text-[15px] font-medium text-danger hover:bg-danger-soft";
export const btnPrimarySmCls =
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] min-h-9 bg-primary px-3 py-1.5 text-[14px] font-semibold text-on-primary hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50";
export const btnPrimaryMdCls =
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] min-h-10 bg-primary px-4 py-2 text-[14px] font-semibold text-on-primary hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50";
export const btnSmCls =
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] min-h-9 border border-line-strong bg-white px-3 py-1.5 text-[14px] font-medium text-ink hover:bg-canvas disabled:opacity-50";

export function IconTitle({ icon, children }: { icon: ReactNode; children: ReactNode; tone?: "blue" | "green" | "pink" | "amber" | "red" | "gray" }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="shrink-0 text-muted">{icon}</span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}

export function Badge({ tone = "zinc", children }: { tone?: "zinc" | "green" | "amber" | "red" | "blue"; children: ReactNode }) {
  const tones = {
    zinc: "bg-black/[0.05] text-ink-2",
    green: "bg-success-soft text-success",
    amber: "bg-warn-soft text-warn",
    red: "bg-danger-soft text-danger",
    blue: "bg-info-soft text-info",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function Notice({ tone = "green", children }: { tone?: "green" | "red" | "amber"; children: ReactNode }) {
  const tones = {
    green: "bg-success-soft text-success",
    red: "bg-danger-soft text-danger",
    amber: "bg-warn-soft text-warn",
  };
  return <div className={`mb-5 rounded-[12px] px-4 py-3 text-[14.5px] leading-normal ${tones[tone]}`}>{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[14px] border border-dashed border-line-strong px-6 py-10 text-center text-[15px] text-muted">{children}</div>
  );
}

export function Stat({ label, value, icon }: { label: string; value: ReactNode; icon?: ReactNode }) {
  return (
    <div className={`${panelCls} p-4`}>
      <div className="flex items-center justify-between text-[13px] font-medium text-muted">
        {label}
        {icon && <span className="text-subtle">{icon}</span>}
      </div>
      <div className="mt-1 text-[24px] font-semibold tabular-nums tracking-[-0.02em] text-ink">{value}</div>
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="mb-2 text-[14px] font-medium text-muted">{children}</div>;
}

export function fmtDate(d: Date | null | undefined, tz = "Europe/Sofia") {
  if (!d) return "—";
  return new Intl.DateTimeFormat("bg-BG", { timeZone: tz, dateStyle: "short", timeStyle: "short" }).format(d);
}

export function fmtNum(n: number | null | undefined) {
  return n == null ? "—" : new Intl.NumberFormat("bg-BG").format(n);
}
