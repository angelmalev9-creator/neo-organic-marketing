"use client";
import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/app/actions/auth";
import { btnCls } from "./ui";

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
        <button className={buttonClass ?? btnCls} disabled={pending}>
          {pending ? (
            <>
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              {pendingText}
            </>
          ) : (
            submit
          )}
        </button>
        {!pending && state?.error && <span className="animate-pop-in text-sm font-medium text-danger">{state.error}</span>}
        {!pending && state?.ok && (
          <span className="inline-flex animate-pop-in items-center gap-1.5 text-sm font-medium text-success">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.2 4.2L19 7" />
            </svg>
            {state.ok}
          </span>
        )}
      </div>
    </form>
  );
}
