"use client";

import { useState, useTransition } from "react";
import { saveBudgetLimits } from "@/app/actions";
import { CATEGORIES, categoryColor } from "@/lib/categories";
import { paiseToInput } from "@/lib/money";

export function BudgetForm({ limits }: { limits: Record<string, number> }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveBudgetLimits(form);
      setMessage(result.error ? { ok: false, text: result.error } : { ok: true, text: "Budgets saved." });
    });
  }

  return (
    <form onSubmit={submit} className="card grid gap-4 sm:grid-cols-2">
      {CATEGORIES.map((category) => (
        <label key={category} className="text-sm">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ background: categoryColor(category) }} />
            {category}
          </span>
          <input
            className="field"
            name={`budget-${category}`}
            inputMode="decimal"
            placeholder="No limit"
            defaultValue={limits[category] ? paiseToInput(limits[category]) : ""}
          />
        </label>
      ))}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="button-primary" disabled={pending}>
          {pending ? "Saving..." : "Save budgets"}
        </button>
        {message && (
          <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-link" : "text-danger"}`}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
