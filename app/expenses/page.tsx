import Link from "next/link";
import { DeleteButton } from "@/components/DeleteButton";
import { ExpenseForm } from "@/components/ExpenseForm";
import { Header } from "@/components/Header";
import { requireAuth } from "@/lib/auth";
import { CATEGORIES, isCategory } from "@/lib/categories";
import { isValidMonth, todayIST } from "@/lib/dates";
import { getExpense, listExpenses } from "@/lib/expenses";
import { formatINR } from "@/lib/money";
import { parseId } from "@/lib/validation";

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  await requireAuth();
  const params = await searchParams;
  const month = typeof params.month === "string" && isValidMonth(params.month) ? params.month : undefined;
  const category = typeof params.category === "string" && isCategory(params.category) ? params.category : undefined;
  const editId = parseId(params.edit);

  const [expenses, editing] = await Promise.all([
    listExpenses({ month, category }),
    editId ? getExpense(editId) : undefined,
  ]);
  const total = expenses.reduce((sum, e) => sum + e.amountPaise, 0);

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <Header />
      <ExpenseForm key={editing?.id ?? "new"} expense={editing} today={todayIST()} />

      <form className="mt-6 flex flex-wrap items-end gap-3" action="/expenses">
        <label className="text-sm">
          Month
          <input className="field" type="month" name="month" defaultValue={month} key={month} />
        </label>
        <label className="text-sm">
          Category
          <select className="field" name="category" defaultValue={category ?? ""} key={category}>
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button className="button-primary">Filter</button>
        {(month || category) && (
          <Link href="/expenses" className="py-2 text-sm text-muted">Clear</Link>
        )}
      </form>

      <p className="mt-4 text-sm text-muted">
        {expenses.length} {expenses.length === 1 ? "expense" : "expenses"}, total {formatINR(total)}
      </p>

      {expenses.length === 0 ? (
        <p className="card mt-2 text-muted">No expenses to show.</p>
      ) : (
        <ul className="card mt-2 divide-y divide-border">
          {expenses.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 basis-40">
                <p className="break-words font-medium">{e.description}</p>
                <p className="text-xs text-muted">{e.category} · {e.spentOn}</p>
              </div>
              <p className="tabular-nums">{formatINR(e.amountPaise)}</p>
              <Link className="text-sm text-accent" aria-label={`Edit ${e.description}`}
                href={{ pathname: "/expenses", query: { ...(month && { month }), ...(category && { category }), edit: e.id } }}>
                Edit
              </Link>
              <DeleteButton id={e.id} label={e.description} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
