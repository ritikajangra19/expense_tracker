"use client";

import { useId, useState, useTransition } from "react";
import { saveBudgetLimits } from "@/app/actions";
import { CATEGORIES, categoryColor } from "@/lib/categories";
import { paiseToInput } from "@/lib/money";
import { budgetProblem, type FieldErrors } from "@/lib/validation";
import { useFeedback } from "./Feedback";
import { FieldError, focusFirstInvalid } from "./FieldError";

export function BudgetForm({ limits }: { limits: Record<string, number> }) {
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [tried, setTried] = useState(false);
  const { toast } = useFeedback();

  function checkAll(form: HTMLFormElement) {
    const found: FieldErrors = {};
    for (const category of CATEGORIES) {
      const name = `budget-${category}`;
      const problem = budgetProblem(String(new FormData(form).get(name) ?? ""));
      if (problem) found[name] = problem;
    }
    return found;
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setTried(true);
    setError(undefined);
    const found = checkAll(formElement);
    setErrors(found);
    if (Object.keys(found).length) return focusFirstInvalid(formElement);
    const form = new FormData(formElement);
    startTransition(async () => {
      const result = await saveBudgetLimits(form);
      if (result.fieldErrors) {
        setErrors(result.fieldErrors);
        return focusFirstInvalid(formElement);
      }
      setError(result.error);
      if (!result.error) {
        setTried(false);
        toast("Budgets saved.");
      }
    });
  }

  // After the first try to save, each box is re-checked as the person types.
  function recheck(name: string, value: string) {
    if (!tried && !errors[name]) return;
    setErrors((old) => {
      const next = { ...old };
      const problem = budgetProblem(value);
      if (problem) next[name] = problem;
      else delete next[name];
      return next;
    });
  }

  return (
    <form onSubmit={submit} noValidate className="card grid gap-4 sm:grid-cols-2">
      {CATEGORIES.map((category) => {
        const name = `budget-${category}`;
        const message = errors[name];
        return (
          <label key={category} className="text-sm">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ background: categoryColor(category) }} />
              {category}
            </span>
            <input
              className="field"
              name={name}
              inputMode="decimal"
              placeholder="No limit"
              defaultValue={limits[category] ? paiseToInput(limits[category]) : ""}
              aria-invalid={message ? true : undefined}
              aria-describedby={message ? `${id}-${category}-error` : undefined}
              onChange={(e) => recheck(name, e.target.value)}
            />
            <FieldError id={`${id}-${category}-error`} message={message} />
          </label>
        );
      })}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="button-primary" disabled={pending}>
          {pending ? "Saving..." : "Save budgets"}
        </button>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
