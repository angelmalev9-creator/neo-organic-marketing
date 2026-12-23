"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { logout } from "@/app/actions/auth";
import { selectBusiness } from "@/app/actions/app";
import { BusinessMark } from "./business-mark";
import { IconCard, IconCheck, IconChevronsUpDown, IconLogout, IconPlus, IconSliders } from "./icons";

export type MenuBusiness = { id: string; name: string; host: string; logoUrl: string | null; accent: string | null };

/**
 * The business on screen, and everything about the account behind it: another business, a new one,
 * the subscription, signing out. A sheet from below on phones, a menu under the button on wider screens.
 */
export function BusinessMenu({ businesses, currentId, email, billing, status, bar = false }: { businesses: MenuBusiness[]; currentId: string; email: string; billing: boolean; status?: string | null; bar?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const current = businesses.find((b) => b.id === currentId) ?? businesses[0];

  useEffect(() => setOpen(false), [path, currentId]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const down = (e: PointerEvent) => {
      if (!bar && !box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", down);
    const before = document.body.style.overflow;
    if (bar) document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", down);
      document.body.style.overflow = before;
    };
  }, [open, bar]);

  if (!current) return null;
  const item = "flex min-h-12 w-full items-center gap-3 px-4 text-left text-[15.5px] font-medium text-ink hover:bg-canvas active:bg-canvas md:min-h-10 md:px-3 md:text-[14.5px]";
  const menu = (
    <>
      <div className="max-h-[46dvh] overflow-y-auto py-1.5">
        {businesses.map((b) => (
          <form key={b.id} action={selectBusiness}>
            <input type="hidden" name="businessId" value={b.id} />
            {/* A post belongs to one business: from there the plan of the other one opens. */}
            {path.startsWith("/dashboard/plan/") && <input type="hidden" name="to" value="plan" />}
            <button className={`${item} py-1.5`} disabled={b.id === current.id}>
              <BusinessMark name={b.name} logoUrl={b.logoUrl} accent={b.accent} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{b.name}</span>
                <span className="block truncate text-[13px] font-normal text-muted">{b.host}</span>
              </span>
              {b.id === current.id && <IconCheck size={18} className="shrink-0 text-primary" strokeWidth={2.25} />}
            </button>
          </form>
        ))}
        <Link href="/dashboard/new" className={item}>
          <span className="grid w-8 place-items-center text-muted">
            <IconPlus size={19} />
          </span>
          Добави бизнес
        </Link>
      </div>
      <div className="border-t border-edge py-1.5">
        {bar && (
          <Link href="/dashboard/settings" className={item}>
            <span className="grid w-8 place-items-center text-muted">
              <IconSliders size={19} />
            </span>
            Настройки на плана
          </Link>
        )}
        {billing && (
          <Link href="/dashboard/billing" className={item}>
            <span className="grid w-8 place-items-center text-muted">
              <IconCard size={19} />
            </span>
            Абонамент
          </Link>
        )}
        <form action={logout}>
          <button className={item}>
            <span className="grid w-8 place-items-center text-muted">
              <IconLogout size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block">Изход</span>
              <span className="block truncate text-[13px] font-normal text-muted">{email}</span>
            </span>
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div ref={box} className="relative min-w-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label={`Бизнес: ${current.name}. Смени или отвори менюто`} className={`press flex w-full min-w-0 items-center gap-2.5 rounded-[10px] text-left ${bar ? "py-1 pr-1" : "border border-edge p-2 hover:bg-canvas/70"}`}>
        <BusinessMark name={current.name} logoUrl={current.logoUrl} accent={current.accent} size={bar ? 30 : 34} />
        <span className="min-w-0 flex-1">
          <span className={`block truncate font-semibold tracking-[-0.01em] text-ink ${bar ? "text-[16px]" : "text-[14.5px]"}`}>{current.name}</span>
          {!bar && <span className="block truncate text-[12.5px] text-muted">{status ?? current.host}</span>}
        </span>
        <IconChevronsUpDown size={16} className="shrink-0 text-subtle" />
      </button>
      {open &&
        (bar ? (
          createPortal(
            <div className="fixed inset-0 z-[70] flex items-end bg-black/40 md:hidden" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
              <div role="menu" className="w-full overflow-hidden rounded-t-[18px] bg-white pb-[max(8px,env(safe-area-inset-bottom))]">
                <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-black/15" />
                {menu}
              </div>
            </div>,
            document.body,
          )
        ) : (
          <div role="menu" className="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-[12px] border border-edge bg-white shadow-[0_12px_32px_-8px_rgb(0_0_0/0.18)]">
            {menu}
          </div>
        ))}
    </div>
  );
}
