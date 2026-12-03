"use client";

import { useEffect, useId, useRef } from "react";

/**
 * The app's pop-up window for forms (for example "Edit expense"). Render it only while it should be
 * open; it closes on Escape, the close button, or a click on the dimmed area.
 * For yes/no questions use `confirm()` from useFeedback instead.
 */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal modal-wide"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 id={id} className="font-display text-xl font-bold">
            {title}
          </h2>
          <button type="button" className="toast-close" aria-label="Close" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
              strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
