"use client";
import { useActionState, useRef } from "react";
import type { FormState } from "@/app/actions/auth";
import { btnGhostCls } from "./ui";

/** One button: choosing the file is enough, it is sent at once. */
export function LogoUpload({ action, businessId, label }: { action: (s: FormState, f: FormData) => Promise<FormState>; businessId: string; label: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={formAction}>
      <input type="hidden" name="businessId" value={businessId} />
      <label className={`${btnGhostCls} cursor-pointer focus-within:ring-3 focus-within:ring-primary/30 ${pending ? "pointer-events-none opacity-50" : ""}`}>
        {pending ? "Качва се…" : label}
        <input type="file" name="logo" accept="image/png,image/svg+xml,image/webp,image/jpeg" className="sr-only" onChange={(e) => e.target.files?.length && form.current?.requestSubmit()} />
      </label>
      {!pending && state?.error && <p className="mt-2 text-[14px] text-danger">{state.error}</p>}
      {!pending && state?.ok && <p className="mt-2 text-[14px] text-success">{state.ok}</p>}
    </form>
  );
}
