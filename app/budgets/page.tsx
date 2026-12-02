import { BudgetForm } from "@/components/BudgetForm";
import { Header } from "@/components/Header";
import { requireAuth } from "@/lib/auth";
import { listBudgets } from "@/lib/expenses";

export default async function BudgetsPage() {
  await requireAuth();
  const budgets = await listBudgets();

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <Header />
      <h1 className="rise font-display text-4xl font-extrabold tracking-tight">Budgets</h1>
      <p className="rise mb-6 mt-2 text-muted" style={{ "--d": "80ms" } as React.CSSProperties}>
        A monthly limit in rupees for each category. Leave a box empty for no limit. Progress shows on your dashboard.
      </p>
      <div className="rise" style={{ "--d": "160ms" } as React.CSSProperties}>
        <BudgetForm limits={Object.fromEntries(budgets)} />
      </div>
    </main>
  );
}
