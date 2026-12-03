"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login, signup, type ActionResult } from "@/app/actions";
import { checkAccountForm, PASSWORD_MIN, type AccountField, type FieldErrors } from "@/lib/validation";
import { FieldError, focusFirstInvalid } from "./FieldError";
import { PasswordInput } from "./PasswordInput";

type Mode = "login" | "signup";

const TEXT = {
  login: { button: "Log in", busy: "Logging in...", switchText: "New to paisa?", switchLabel: "Create an account", switchHref: "/signup" },
  signup: { button: "Create account", busy: "Creating your account...", switchText: "Already have an account?", switchLabel: "Log in", switchHref: "/login" },
} as const;

/** The login and sign-up form. Problems show under each field, never as browser bubbles. */
export function AccountForm({ mode }: { mode: Mode }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(mode === "login" ? login : signup, {});
  const [fields, setFields] = useState({ email: "", password: "" });
  const [tried, setTried] = useState(false);
  // The server's message for a field stays until that field is changed.
  const [cleared, setCleared] = useState<Partial<Record<AccountField, ActionResult>>>({});
  const text = TEXT[mode];
  const isNew = mode === "signup";

  const live: FieldErrors<AccountField> = tried ? checkAccountForm(fields.email, fields.password, isNew) : {};
  const fromServer = (field: AccountField) => (cleared[field] === state ? undefined : state.fieldErrors?.[field]);
  const errors: FieldErrors<AccountField> = {
    email: live.email ?? fromServer("email"),
    password: live.password ?? fromServer("password"),
  };

  function change(field: AccountField, value: string) {
    setFields((old) => ({ ...old, [field]: value }));
    setCleared((old) => ({ ...old, [field]: state }));
  }

  const hintId = isNew ? `${mode}-password-hint` : undefined;
  const describe = (field: AccountField) =>
    errors[field]
      ? { "aria-invalid": true, "aria-describedby": `${mode}-${field}-error` }
      : field === "password" && hintId
        ? { "aria-describedby": hintId }
        : {};

  return (
    <div className="flex flex-col gap-5">
      <form
        action={action}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          setTried(true);
          if (Object.keys(checkAccountForm(fields.email, fields.password, isNew)).length) {
            event.preventDefault();
            focusFirstInvalid(event.currentTarget);
          }
        }}
      >
        <label className="block text-sm">
          Email
          <input className="field" name="email" inputMode="email" autoComplete="email" autoCapitalize="none"
            spellCheck={false} placeholder="name@example.com" value={fields.email} {...describe("email")}
            onChange={(e) => change("email", e.target.value)} />
          <FieldError id={`${mode}-email-error`} message={errors.email} />
        </label>
        {/* A div, not a label: the Show button can't sit inside the label. */}
        <div className="text-sm">
          <label htmlFor={`${mode}-password`}>Password</label>
          <PasswordInput id={`${mode}-password`} name="password" value={fields.password} {...describe("password")}
            autoComplete={isNew ? "new-password" : "current-password"}
            onChange={(e) => change("password", e.target.value)} />
          {errors.password ? (
            <FieldError id={`${mode}-password-error`} message={errors.password} />
          ) : (
            isNew && <p id={hintId} className="field-hint">At least {PASSWORD_MIN} characters.</p>
          )}
        </div>
        {state.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}
        <button className="button-primary w-full" disabled={pending}>
          {pending ? text.busy : text.button}
        </button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border pt-4 text-sm">
        <span className="whitespace-nowrap text-muted">{text.switchText}</span>
        <Link href={text.switchHref} className="button-ghost button-sm whitespace-nowrap">
          {text.switchLabel}
        </Link>
      </div>
    </div>
  );
}
