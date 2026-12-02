"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveExpense } from "@/app/actions";
import { CATEGORIES, type Category } from "@/lib/categories";
import type { Expense } from "@/lib/expenses";
import { paiseToInput } from "@/lib/money";
import { useCategorySuggestion } from "./useCategorySuggestion";

export function ExpenseForm({ expense, today }: { expense?: Expense; today: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [amount, setAmount] = useState(expense ? paiseToInput(expense.amountPaise) : "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [spentOn, setSpentOn] = useState(expense?.spentOn ?? today);
  // undefined means "follow the suggestion"; a value means the user chose it.
  const [chosen, setChosen] = useState<Category | undefined>(expense?.category);
  const suggestion = useCategorySuggestion(description, chosen === undefined);
  const category = chosen ?? suggestion.category ?? "Other";
  // Saving while a suggestion is on its way would store "Other" by mistake.
  const waiting = chosen === undefined && suggestion.status === "loading";

  const hint =
    chosen !== undefined
      ? ""
      : {
          idle: "Type a description to get a suggestion.",
          loading: "Suggesting... (the first time downloads a small model). Or choose a category.",
          ready: "Suggested automatically. You can change it.",
          failed: "Suggestion unavailable. Choose a category.",
        }[suggestion.status];

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveExpense(form);
      setError(result.error);
      if (result.error) return;
      if (expense) {
        router.push("/expenses");
      } else {
        setAmount("");
        setDescription("");
        setChosen(undefined);
      }
    });
  }

  return (
    <form onSubmit={submit} className="card grid gap-3 sm:grid-cols-2">
      <h2 className="font-semibold sm:col-span-2">{expense ? "Edit expense" : "Add expense"}</h2>
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <label className="text-sm sm:col-span-2">
        Description
        <input className="field" name="description" required maxLength={200} value={description}
          onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Uber to office" />
      </label>
      <label className="text-sm">
        Amount (₹)
        <input className="field" name="amount" required inputMode="decimal" value={amount}
          onChange={(e) => setAmount(e.target.value)} placeholder="250.00" />
      </label>
      <label className="text-sm">
        Date
        <input className="field" type="date" name="spentOn" required min="2000-01-01" value={spentOn}
          onChange={(e) => setSpentOn(e.target.value)} />
      </label>
      <label className="text-sm sm:col-span-2">
        Category
        <select className="field" name="category" value={category}
          onChange={(e) => setChosen(e.target.value as Category)}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <p className="text-xs text-muted sm:col-span-2" aria-live="polite">{hint}</p>
      {error && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>
      )}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="button-primary" disabled={pending || waiting}>
          {pending ? "Saving..." : expense ? "Save changes" : "Add expense"}
        </button>
        {expense && (
          <button type="button" className="cursor-pointer text-sm text-muted" onClick={() => router.push("/expenses")}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
