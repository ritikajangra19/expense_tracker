"use client";

import { useState } from "react";
import type { Expense } from "@/lib/expenses";
import { ExpenseForm } from "./ExpenseForm";
import { Modal } from "./Modal";

/** "Edit" in an expense row: opens the expense in a pop-up window instead of another page. */
export function EditExpenseButton({ expense, today }: { expense: Expense; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="button-ghost button-sm" aria-label={`Edit ${expense.description}`} onClick={() => setOpen(true)}>
        Edit
      </button>
      {open && (
        <Modal title="Edit expense" onClose={() => setOpen(false)}>
          <ExpenseForm expense={expense} today={today} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}
