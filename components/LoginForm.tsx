"use client";

import { useActionState, useState } from "react";
import { login } from "@/app/actions";
import { FieldError } from "./FieldError";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  const [empty, setEmpty] = useState(false);
  const message = empty ? "Please enter your password." : state.fieldErrors?.password;

  return (
    <form
      action={action}
      noValidate
      className="space-y-3"
      onSubmit={(event) => {
        const password = new FormData(event.currentTarget).get("password");
        if (!password) {
          event.preventDefault();
          setEmpty(true);
          event.currentTarget.querySelector("input")?.focus();
        }
      }}
    >
      <label className="block text-sm">
        Password
        <input
          className="field"
          type="password"
          name="password"
          autoComplete="current-password"
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? "password-error" : undefined}
          onChange={(e) => e.target.value && setEmpty(false)}
        />
        <FieldError id="password-error" message={message} />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button className="button-primary w-full" disabled={pending}>
        {pending ? "Checking..." : "Log in"}
      </button>
    </form>
  );
}
