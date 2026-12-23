"use client";
import { useActionState, type ReactNode } from "react";
import Link from "next/link";
import type { FormState } from "@/app/actions/auth";
import { btnCls, inputCls } from "./ui";

export function AuthForm({
  mode,
  action,
}: {
  mode: "login" | "register";
  action: (s: FormState, f: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      {mode === "register" && (
        <Field label="Име">
          <input name="name" autoComplete="name" className={inputCls} required />
        </Field>
      )}
      <Field label="Имейл">
        <input name="email" type="email" inputMode="email" autoCapitalize="none" autoComplete="email" className={inputCls} required />
      </Field>
      <Field label="Парола" hint={mode === "register" ? "Поне 8 символа" : undefined}>
        <input name="password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} className={inputCls} required minLength={mode === "register" ? 8 : 1} />
      </Field>
      {state?.error && (
        <p role="alert" className="rounded-[10px] bg-danger-soft px-3 py-2.5 text-[14.5px] text-danger">
          {state.error}
        </p>
      )}
      <button className={`${btnCls} w-full`} disabled={pending}>
        {pending ? "Момент…" : mode === "login" ? "Вход" : "Създай акаунт"}
      </button>
      <p className="text-center text-[14.5px] text-muted">
        {mode === "login" ? (
          <>
            Нямате акаунт?{" "}
            <Link className="font-medium text-primary-ink hover:underline" href="/register">
              Регистрация
            </Link>
          </>
        ) : (
          <>
            Имате акаунт?{" "}
            <Link className="font-medium text-primary-ink hover:underline" href="/login">
              Вход
            </Link>
          </>
        )}
      </p>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-3 text-[14px] font-medium text-ink-2">
        {label}
        {hint && <span className="text-[13px] font-normal text-muted">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
