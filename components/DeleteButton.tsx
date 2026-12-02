"use client";

import { useFormStatus } from "react-dom";
import { removeExpense } from "@/app/actions";

function Button({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="cursor-pointer text-sm text-red-600 disabled:opacity-50" disabled={pending}
      aria-label={`Delete ${label}`}>
      Delete
    </button>
  );
}

export function DeleteButton({ id, label }: { id: number; label: string }) {
  return (
    <form action={removeExpense}
      onSubmit={(e) => {
        if (!confirm(`Delete "${label}"?`)) e.preventDefault();
      }}>
      <input type="hidden" name="id" value={id} />
      <Button label={label} />
    </form>
  );
}
