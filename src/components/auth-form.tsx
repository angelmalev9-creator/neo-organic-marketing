"use client";
import { useActionState } from "react";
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
    <form action={formAction} className="space-y-3">
      {mode === "register" && <input name="name" placeholder="Име" autoComplete="name" className={inputCls} required />}
      <input name="email" type="email" placeholder="Имейл" autoComplete="email" className={inputCls} required />
      <input
        name="password"
        type="password"
        placeholder="Парола"
        autoComplete={mode === "register" ? "new-password" : "current-password"}
        className={inputCls}
        required
        minLength={mode === "register" ? 8 : 1}
      />
      {state?.error && <p className="animate-pop-in rounded-xl bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{state.error}</p>}
      <button className={`${btnCls} mt-2 w-full py-3!`} disabled={pending}>
        {pending ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> Момент…
          </>
        ) : mode === "login" ? (
          "Вход"
        ) : (
          "Създай акаунт"
        )}
      </button>
      <p className="pt-2 text-center text-sm text-muted">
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
