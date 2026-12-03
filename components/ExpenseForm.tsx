"use client";

import { useId, useState, useTransition } from "react";
import { saveExpense } from "@/app/actions";
import { CATEGORIES, categoryColor, type Category } from "@/lib/categories";
import type { Expense } from "@/lib/expenses";
import { paiseToInput } from "@/lib/money";
import { checkExpense, type ExpenseField, type FieldErrors } from "@/lib/validation";
import { DatePicker } from "./DatePicker";
import { useFeedback } from "./Feedback";
import { FieldError, focusFirstInvalid } from "./FieldError";
import { Select } from "./Select";
import { useCategorySuggestion } from "./useCategorySuggestion";

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c, color: categoryColor(c) }));

/**
 * Adds a new expense (as a card on the Expenses page), or edits one when given `expense`
 * (inside the Edit window; `onDone` closes it).
 */
export function ExpenseForm({ expense, today, onDone }: { expense?: Expense; today: string; onDone?: () => void }) {
  const { toast } = useFeedback();
  const [pending, startTransition] = useTransition();
  const id = useId();
  const [error, setError] = useState<string>();
  const [tried, setTried] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors<ExpenseField>>({});
  const [amount, setAmount] = useState(expense ? paiseToInput(expense.amountPaise) : "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [spentOn, setSpentOn] = useState(expense?.spentOn ?? today);
  // undefined means "follow the suggestion"; a value means the user chose it.
  const [chosen, setChosen] = useState<Category | undefined>(expense?.category);
  const suggestion = useCategorySuggestion(description, chosen === undefined);
  const category = chosen ?? suggestion.category ?? "Other";

  const hint =
    chosen !== undefined
      ? ""
      : {
          idle: "Start typing and we'll pick a category for you.",
          loading: "Picking a category...",
          ready: "Picked for you. Change it if it's not right.",
          failed: "Please choose a category.",
        }[suggestion.status];

  // Messages appear after the first try to save, then update as the person types.
  const fields = { description, amount, spentOn, category };
  const live = tried ? checkExpense(fields) : null;
  const errors: FieldErrors<ExpenseField> = live && !live.ok ? { ...live.fieldErrors } : {};
  for (const [field, message] of Object.entries(serverErrors) as [ExpenseField, string | undefined][]) {
    if (message) errors[field] = message;
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setTried(true);
    setServerErrors({});
    setError(undefined);
    if (!checkExpense(fields).ok) return focusFirstInvalid(formElement);
    const form = new FormData(formElement);
    startTransition(async () => {
      const result = await saveExpense(form);
      if (result.fieldErrors) {
        setServerErrors(result.fieldErrors);
        return focusFirstInvalid(formElement);
      }
      setError(result.error);
      if (result.error) return;
      toast(expense ? "Changes saved." : "Expense added.");
      setTried(false);
      if (expense) {
        onDone?.();
      } else {
        setAmount("");
        setDescription("");
        setChosen(undefined);
      }
    });
  }

  // Typing in a field clears the message the server gave for it.
  function edit<T>(field: ExpenseField, set: (value: T) => void) {
    return (value: T) => {
      set(value);
      if (serverErrors[field]) setServerErrors((old) => ({ ...old, [field]: undefined }));
    };
  }

  const describe = (field: ExpenseField) =>
    errors[field] ? { "aria-invalid": true, "aria-describedby": `${id}-${field}-error` } : {};

  return (
    <form onSubmit={submit} noValidate className={`grid gap-4 sm:grid-cols-2 ${expense ? "" : "card"}`}>
      {!expense && <h2 className="font-display text-xl font-bold sm:col-span-2">Add expense</h2>}
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <label className="text-sm sm:col-span-2">
        Description
        <input className="field" name="description" value={description} {...describe("description")}
          onChange={(e) => edit("description", setDescription)(e.target.value)} placeholder="e.g. Uber to office" />
        <FieldError id={`${id}-description-error`} message={errors.description} />
      </label>
      <label className="text-sm">
        Amount (₹)
        <input className="field" name="amount" inputMode="decimal" value={amount} {...describe("amount")}
          onChange={(e) => edit("amount", setAmount)(e.target.value)} placeholder="250.00" />
        <FieldError id={`${id}-amount-error`} message={errors.amount} />
      </label>
      <DatePicker mode="day" label="Date" name="spentOn" value={spentOn} onChange={edit("spentOn", setSpentOn)}
        error={errors.spentOn} />
      <Select className="sm:col-span-2" label="Category" name="category" options={CATEGORY_OPTIONS} value={category}
        onChange={edit("category", (c: string) => setChosen(c as Category))} error={errors.category} />
      {hint && <p className="-mt-2 text-xs text-muted sm:col-span-2" aria-live="polite">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>
      )}
      <p className="sr-only" role="status">
        {Object.values(errors).some(Boolean) ? "Please fix the highlighted fields." : ""}
      </p>
      <div className={`flex items-center gap-2 sm:col-span-2 ${expense ? "justify-end" : ""}`}>
        {expense && (
          <button type="button" className="button-ghost" onClick={onDone}>
            Cancel
          </button>
        )}
        <button className="button-primary" disabled={pending}>
          {pending ? "Saving..." : expense ? "Save changes" : "Add expense"}
        </button>
      </div>
    </form>
  );
}
