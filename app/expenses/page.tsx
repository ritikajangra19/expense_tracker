import Link from "next/link";
import { DeleteButton } from "@/components/DeleteButton";
import { ExpenseForm } from "@/components/ExpenseForm";
import { Header } from "@/components/Header";
import { Reveal } from "@/components/Reveal";
import { requireAuth } from "@/lib/auth";
import { CATEGORIES, categoryColor } from "@/lib/categories";
import { todayIST } from "@/lib/dates";
import { getExpense, listExpenses } from "@/lib/expenses";
import { parseFilters } from "@/lib/filters";
import { formatINR } from "@/lib/money";
import { parseId } from "@/lib/validation";

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  await requireAuth();
  const params = await searchParams;
  const filters = parseFilters(params);
  const editId = parseId(params.edit);

  const [expenses, editing] = await Promise.all([listExpenses(filters), editId ? getExpense(editId) : undefined]);
  const total = expenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const filtered = Boolean(filters.month || filters.category || filters.q);

  const keep = { ...(filters.month && { month: filters.month }), ...(filters.category && { category: filters.category }), ...(filters.q && { q: filters.q }) };

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8">
      <Header />
      <h1 className="rise font-display text-4xl font-extrabold tracking-tight">Expenses</h1>

      <div className="rise" style={{ "--d": "100ms" } as React.CSSProperties}>
        <ExpenseForm key={editing?.id ?? "new"} expense={editing} today={todayIST()} />
      </div>

      <Reveal>
        <form className="card flex flex-wrap items-end gap-4" action="/expenses">
          <label className="min-w-40 flex-1 text-sm">
            Search
            <input className="field" type="search" name="q" defaultValue={filters.q} key={filters.q} placeholder="e.g. uber" maxLength={100} />
          </label>
          <label className="text-sm">
            Month
            <input className="field" type="month" name="month" defaultValue={filters.month} key={filters.month} />
          </label>
          <label className="text-sm">
            Category
            <select className="field" name="category" defaultValue={filters.category ?? ""} key={filters.category}>
              <option value="">All</option>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <button className="button-primary">Filter</button>
          {filtered && (
            <Link href="/expenses" className="py-2 text-sm text-muted underline">
              Clear
            </Link>
          )}
        </form>
      </Reveal>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}, total{" "}
            <span className="font-semibold text-foreground">{formatINR(total)}</span>
          </p>
          {expenses.length > 0 && (
            <a href={`/expenses/export?${new URLSearchParams(keep)}`} className="button-ghost text-sm" download>
              Download CSV
            </a>
          )}
        </div>

        {expenses.length === 0 ? (
          <p className="card text-muted">{filtered ? "Nothing matches these filters." : "No expenses yet. Add your first one above."}</p>
        ) : (
          <ul className="card divide-y divide-border !py-2">
            {expenses.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-4">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: categoryColor(e.category) }} />
                <div className="min-w-0 flex-1 basis-40">
                  <p className="break-words font-medium">{e.description}</p>
                  <p className="text-xs text-muted">
                    {e.category} · {e.spentOn}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatINR(e.amountPaise)}</p>
                <Link
                  className="text-sm font-semibold text-link underline"
                  aria-label={`Edit ${e.description}`}
                  href={{ pathname: "/expenses", query: { ...keep, edit: e.id } }}
                >
                  Edit
                </Link>
                <DeleteButton id={e.id} label={e.description} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
