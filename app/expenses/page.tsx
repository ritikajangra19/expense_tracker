import Form from "next/form";
import Link from "next/link";
import { DatePicker } from "@/components/DatePicker";
import { DeleteButton } from "@/components/DeleteButton";
import { EditExpenseButton } from "@/components/EditExpenseButton";
import { ExpenseForm } from "@/components/ExpenseForm";
import { Header } from "@/components/Header";
import { Reveal } from "@/components/Reveal";
import { Select } from "@/components/Select";
import { requireAuth } from "@/lib/auth";
import { CATEGORIES, categoryColor } from "@/lib/categories";
import { dateLabel, todayIST } from "@/lib/dates";
import { listExpenses } from "@/lib/expenses";
import { parseFilters } from "@/lib/filters";
import { formatINR } from "@/lib/money";
import { getAmountStyle } from "@/lib/prefs";

const CATEGORY_FILTER = [
  { value: "", label: "All categories" },
  ...CATEGORIES.map((c) => ({ value: c, label: c, color: categoryColor(c) })),
];

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const user = await requireAuth();
  const filters = parseFilters(await searchParams);
  const [expenses, amounts] = await Promise.all([listExpenses(user.id, filters), getAmountStyle()]);
  const total = expenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const filtered = Boolean(filters.month || filters.category || filters.q);
  const today = todayIST();

  const keep = { ...(filters.month && { month: filters.month }), ...(filters.category && { category: filters.category }), ...(filters.q && { q: filters.q }) };

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8">
      <Header />
      <h1 className="rise font-display text-4xl font-extrabold tracking-tight">Expenses</h1>

      <div className="rise" style={{ "--d": "100ms" } as React.CSSProperties}>
        <ExpenseForm today={today} />
      </div>

      <Reveal>
        {/* next/form changes the address without reloading the whole page. */}
        <Form className="card grid items-end gap-4 sm:grid-cols-3" action="/expenses" key={JSON.stringify(keep)}>
          <label className="text-sm">
            Search
            <input className="field" type="search" name="q" defaultValue={filters.q} placeholder="e.g. uber" maxLength={100} />
          </label>
          <DatePicker mode="month" label="Month" name="month" defaultValue={filters.month} clearable placeholder="Any month" />
          <Select label="Category" name="category" options={CATEGORY_FILTER} defaultValue={filters.category ?? ""} />
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <button className="button-primary">Filter</button>
            {filtered && (
              <Link href="/expenses" className="button-ghost">
                Clear filters
              </Link>
            )}
          </div>
        </Form>
      </Reveal>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}, total{" "}
            <span className="font-semibold text-foreground">{formatINR(total, amounts)}</span>
          </p>
          {expenses.length > 0 && (
            <a href={`/expenses/export?${new URLSearchParams(keep)}`} className="button-ghost button-sm" download>
              Download CSV
            </a>
          )}
        </div>

        {expenses.length === 0 ? (
          <p className="card text-muted">{filtered ? "Nothing matches these filters." : "No expenses yet. Add your first one above."}</p>
        ) : (
          <ul className="card divide-y divide-border !py-2">
            {expenses.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: categoryColor(e.category) }} />
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium">{e.description}</p>
                  <p className="text-xs text-muted">
                    {e.category} · {dateLabel(e.spentOn)}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatINR(e.amountPaise, amounts)}</p>
                {/* Actions sit together: under the row on phones, at the end of the row on wider screens. */}
                <div className="flex w-full justify-end gap-2 sm:w-auto">
                  <EditExpenseButton expense={e} today={today} />
                  <DeleteButton id={e.id} label={e.description} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
