"use client";

import { useTransition } from "react";
import { removeExpense } from "@/app/actions";
import { useFeedback } from "./Feedback";

export function DeleteButton({ id, label }: { id: number; label: string }) {
  const { confirm, toast } = useFeedback();
  const [pending, start] = useTransition();

  async function ask() {
    const ok = await confirm({
      title: "Delete this expense?",
      message: `"${label}" will be removed for good. This can't be undone. If it's in your Notion table, that row moves to Notion's Trash too.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    start(async () => {
      const form = new FormData();
      form.set("id", String(id));
      try {
        await removeExpense(form);
        toast(`Deleted "${label}".`);
      } catch (error) {
        console.error("Deleting failed", error);
        toast("Couldn't delete this. Please try again.", { bad: true });
      }
    });
  }

  return (
    <button type="button" className="button-ghost button-sm text-danger" onClick={ask} disabled={pending}
      aria-label={`Delete ${label}`}>
      {pending ? "Deleting..." : "Delete"}
    </button>
  );
}
