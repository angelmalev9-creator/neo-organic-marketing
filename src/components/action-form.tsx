"use client";
import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/app/actions/auth";

/** Form bound to a server action that returns {ok|error}; shows pending text and the result. */
export function ActionForm({
  action,
  children,
  submit,
  pendingText = "Момент…",
  className = "",
  buttonClass,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  children?: ReactNode;
  submit: ReactNode;
  pendingText?: string;
  className?: string;
  buttonClass?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button
          className={
            buttonClass ??
            "inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400 disabled:opacity-50"
          }
          disabled={pending}
        >
          {pending ? (
            <>
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
              {pendingText}
            </>
          ) : (
            submit
          )}
        </button>
        {!pending && state?.error && <span className="text-sm text-red-400">{state.error}</span>}
        {!pending && state?.ok && <span className="text-sm text-emerald-400">{state.ok}</span>}
      </div>
    </form>
  );
}
