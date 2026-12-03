"use client";

import { useState } from "react";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "className">;

/** A password box with an eye button inside its right edge to show or hide what's typed. */
export function PasswordInput(props: Props) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative mt-[0.35rem]">
      <input {...props} type={shown ? "text" : "password"} className="field !mt-0 pr-12"
        autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button
        type="button"
        className="button-ghost absolute right-1.5 top-1/2 -translate-y-1/2 !border-transparent !p-1.5 text-muted"
        aria-label={shown ? "Hide password" : "Show password"}
        title={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        onClick={() => setShown((s) => !s)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {/* Open eye while hidden (click to show); crossed-out eye while shown (click to hide). */}
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="3" />
          {shown && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </div>
  );
}
