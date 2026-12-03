"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Open/close state for a small pop-up (calendar, dropdown). It closes on a click outside,
 * and on Escape without also closing a surrounding dialog. Spread `rootProps` on the wrapper.
 */
export function usePopover<T extends HTMLElement = HTMLDivElement>() {
  const root = useRef<T>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);

  const rootProps = {
    ref: root,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (open && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    },
  };

  return { open, setOpen, close, trigger, rootProps };
}
