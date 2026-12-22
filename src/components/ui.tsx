import type { ReactNode } from "react";

export function Card({ title, actions, children, className = "" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[22px] bg-surface p-6 shadow-card ring-1 ring-black/[0.04] ${className}`}>
      {(title || actions) && (
        <div className="mb-5 flex items-center justify-between gap-3">
          {title && <h2 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em] text-ink md:text-[40px]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export const inputCls =
  "w-full rounded-xl border border-transparent bg-field px-3.5 py-2.5 text-[15px] text-ink placeholder:text-subtle outline-none transition duration-300 hover:bg-[#efefed] focus:border-primary/50 focus:bg-white focus:ring-4 focus:ring-primary/15";
export const selectCls =
  "rounded-xl border border-transparent bg-field px-3 py-2 text-sm text-ink outline-none transition duration-300 hover:bg-[#efefed] focus:border-primary/50 focus:bg-white focus:ring-4 focus:ring-primary/15";
export const btnCls =
  "press inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-[15px] font-medium text-on-primary shadow-[0_1px_2px_rgb(0_0_0/0.08),0_6px_16px_-6px_rgb(254_95_4/0.55)] hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50";
export const btnDarkCls =
  "press inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[15px] font-medium text-white shadow-[0_1px_2px_rgb(0_0_0/0.1),0_8px_20px_-8px_rgb(0_0_0/0.45)] hover:bg-black disabled:pointer-events-none disabled:opacity-50";
export const btnGhostCls =
  "press inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-ink ring-1 ring-line-strong hover:bg-canvas disabled:pointer-events-none disabled:opacity-50";
export const btnDangerCls =
  "press inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-danger ring-1 ring-danger/25 hover:bg-danger-soft";
export const btnPrimarySmCls =
  "press inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-medium text-on-primary hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50";
export const btnPrimaryMdCls =
  "press inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50";
export const btnSmCls =
  "press inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-line-strong hover:bg-canvas disabled:opacity-50";

export function IconTitle({ icon, children, tone = "blue" }: { icon: ReactNode; children: ReactNode; tone?: "blue" | "green" | "pink" | "amber" | "red" | "gray" }) {
  const tones = {
    blue: "bg-info-soft text-info",
    green: "bg-success-soft text-success",
    pink: "bg-primary-soft text-primary-ink",
    amber: "bg-warn-soft text-warn",
    red: "bg-danger-soft text-danger",
    gray: "bg-canvas text-ink-2",
  };
  return (
    <span className="flex items-center gap-3">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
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
  return <div className={`mb-6 animate-pop-in rounded-2xl px-4 py-3 text-sm font-medium ${tones[tone]}`}>{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-canvas/60 px-6 py-10 text-center text-sm text-muted">{children}</div>
  );
}

export function Stat({ label, value, icon }: { label: string; value: ReactNode; icon?: ReactNode }) {
  return (
    <div className="lift rounded-[22px] bg-surface p-5 shadow-card ring-1 ring-black/[0.04]">
      <div className="flex items-center justify-between text-[13px] font-medium text-muted">
        {label}
        {icon && <span className="text-subtle">{icon}</span>}
      </div>
      <div className="mt-2 text-[30px] font-semibold tabular-nums tracking-[-0.03em] text-ink">{value}</div>
    </div>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="mb-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-subtle">{children}</div>;
}

export function fmtDate(d: Date | null | undefined, tz = "Europe/Sofia") {
  if (!d) return "—";
  return new Intl.DateTimeFormat("bg-BG", { timeZone: tz, dateStyle: "short", timeStyle: "short" }).format(d);
}

export function fmtNum(n: number | null | undefined) {
  return n == null ? "—" : new Intl.NumberFormat("bg-BG").format(n);
}
