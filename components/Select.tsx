"use client";

import { useId, useState } from "react";
import { FieldError } from "./FieldError";
import { usePopover } from "./usePopover";

// The app's own dropdown, used instead of <select> so the list matches both themes.
// Keyboard: Enter/Space/Arrow keys open it; arrows move; Enter picks; Escape closes.
// With `name` it also works inside a normal <form>, through a hidden input.

export type SelectOption = { value: string; label: string; color?: string };

type Props = {
  label: string;
  options: SelectOption[];
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  className?: string;
  /** A message shown under the field when it needs fixing. */
  error?: string;
};

export function Select({ label, options, name, value, defaultValue, onChange, className = "", error }: Props) {
  const id = useId();
  const { open, setOpen, close, trigger, rootProps } = usePopover();
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const current = value ?? inner;
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === current));
  const [active, setActive] = useState(selectedIndex);
  const selected = options[selectedIndex];

  function show() {
    setActive(selectedIndex);
    setOpen(true);
  }

  function pick(index: number) {
    const next = options[index].value;
    if (value === undefined) setInner(next);
    onChange?.(next);
    close();
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    const moves: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 };
    if (event.key in moves) {
      event.preventDefault();
      setActive(Math.min(options.length - 1, Math.max(0, moves[event.key])));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pick(active);
    } else if (event.key === "Tab") {
      close(false);
    }
  }

  const dot = (color?: string) =>
    color ? <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" /> : null;

  return (
    <div className={`relative text-sm ${className}`} {...rootProps}>
      <span id={`${id}-label`}>{label}</span>
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={trigger}
        type="button"
        role="combobox"
        className="field flex items-center gap-2.5 text-left"
        aria-labelledby={`${id}-label`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-option-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={onKeyDown}
      >
        {dot(selected?.color)}
        <span className="flex-1 truncate">{selected?.label}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
          strokeLinecap="round" strokeLinejoin="round"
          className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <FieldError id={`${id}-error`} message={error} />

      {open && (
        <ul id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`}
          className="popover absolute left-0 right-0 top-full mt-2 max-h-80 overflow-y-auto !p-1.5">
          {options.map((option, index) => {
            const isSelected = index === selectedIndex;
            return (
              <li
                key={option.value}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={isSelected}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 ${
                  index === active ? "bg-soft" : ""
                } ${isSelected ? "font-semibold" : ""}`}
                onPointerEnter={() => setActive(index)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(index)}
              >
                {dot(option.color)}
                <span className="flex-1">{option.label}</span>
                {isSelected && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                    strokeLinecap="round" strokeLinejoin="round" className="text-link" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
