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
      {mode === "register" && <input name="name" placeholder="Име" className={inputCls} required />}
      <input name="email" type="email" placeholder="Имейл" className={inputCls} required />
      <input name="password" type="password" placeholder="Парола" className={inputCls} required minLength={mode === "register" ? 8 : 1} />
      {state?.error && <p className="text-sm text-red-400">{state.error}</p>}
      <button className={`${btnCls} w-full`} disabled={pending}>
        {pending ? "Момент…" : mode === "login" ? "Вход" : "Създай акаунт"}
      </button>
      <p className="text-center text-sm text-zinc-400">
        {mode === "login" ? (
          <>Нямате акаунт? <Link className="text-emerald-400" href="/register">Регистрация</Link></>
        ) : (
          <>Имате акаунт? <Link className="text-emerald-400" href="/login">Вход</Link></>
        )}
      </p>
    </form>
  );
}
