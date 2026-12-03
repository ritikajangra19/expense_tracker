"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// One confirm box and one toast for the whole app, so every "Are you sure?" and
// every "Done" message looks and behaves the same. Use `useFeedback()` in any client component.

type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel: string;
  /** Red confirm button, for things that can't be undone (delete, log out, disconnect). */
  danger?: boolean;
};
type Toast = { id: number; text: string; bad?: boolean };
type Feedback = {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  toast: (text: string, options?: { bad?: boolean }) => void;
};

const FeedbackContext = createContext<Feedback | null>(null);

export function useFeedback() {
  const feedback = useContext(FeedbackContext);
  if (!feedback) throw new Error("useFeedback must be used inside <FeedbackProvider>.");
  return feedback;
}

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<(ok: boolean) => void>(undefined);
  const [asking, setAsking] = useState<ConfirmOptions>();
  const [toasts, setToasts] = useState<Toast[]>([]);

  const confirm = useCallback((options: ConfirmOptions) => {
    answer.current?.(false);
    setAsking(options);
    return new Promise<boolean>((resolve) => {
      answer.current = resolve;
    });
  }, []);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const toast = useCallback(
    (text: string, options?: { bad?: boolean }) => {
      const id = Date.now() + Math.random();
      setToasts((list) => [...list.slice(-2), { id, text, bad: options?.bad }]);
      setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );

  useEffect(() => {
    if (asking && !dialog.current?.open) dialog.current?.showModal();
  }, [asking]);

  function close(ok: boolean) {
    answer.current?.(ok);
    answer.current = undefined;
    dialog.current?.close();
    setAsking(undefined);
  }

  return (
    <FeedbackContext.Provider value={{ confirm, toast }}>
      {children}

      <dialog
        ref={dialog}
        className="modal"
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          e.preventDefault();
          close(false);
        }}
        onClick={(e) => {
          // A click on the dimmed area outside the box counts as "Cancel".
          if (e.target === e.currentTarget) close(false);
        }}
      >
        {asking && (
          <div className="flex flex-col gap-4 p-6">
            <h2 id="confirm-title" className="font-display text-xl font-bold">
              {asking.title}
            </h2>
            {asking.message && <p className="text-muted">{asking.message}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="button-ghost" onClick={() => close(false)} autoFocus>
                Cancel
              </button>
              <button
                type="button"
                className={asking.danger ? "button-danger" : "button-primary"}
                onClick={() => close(true)}
              >
                {asking.confirmLabel}
              </button>
            </div>
          </div>
        )}
      </dialog>

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.bad ? "toast-bad" : ""}`}>
            <p>{t.text}</p>
            <button type="button" className="toast-close" aria-label="Close message" onClick={() => dismiss(t.id)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

/** Shows one toast when a page opens, e.g. "You're logged out." after logging out. */
/** Shows a toast once when the page opens. `param` is removed from the address so a refresh doesn't repeat it. */
export function ToastOnLoad({ text, param }: { text: string; param?: string }) {
  const { toast } = useFeedback();
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    toast(text);
    if (param) {
      const url = new URL(window.location.href);
      url.searchParams.delete(param);
      // `null` state, as in Next's docs, so the router picks up the new address.
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }, [text, toast, param]);
  return null;
}
