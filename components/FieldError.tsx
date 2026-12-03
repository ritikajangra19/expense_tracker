// The small red message under a form field that needs fixing.
// Give the field `aria-invalid` and `aria-describedby={id}` so screen readers read it too.
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25"
        strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M12 7.5v5.25M12 16.25v.25" />
      </svg>
      <span>{message}</span>
    </p>
  );
}

/** Moves focus to the first field marked invalid inside a form. */
export function focusFirstInvalid(form: HTMLElement | null) {
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus());
}
