import { BudgetForm } from "@/components/BudgetForm";
import { Header } from "@/components/Header";
import { requireAuth } from "@/lib/auth";
import { listBudgets } from "@/lib/expenses";

export default async function BudgetsPage() {
  const user = await requireAuth();
  const budgets = await listBudgets(user.id);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8">
      <Header />
      <div className="rise flex flex-col gap-2">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Budgets</h1>
        <p className="text-muted">
          A monthly limit in rupees for each category. Leave a box empty for no limit. Progress shows on your dashboard.
        </p>
      </div>
      <div className="rise" style={{ "--d": "120ms" } as React.CSSProperties}>
        <BudgetForm limits={Object.fromEntries(budgets)} />
      </div>
    </main>
  );
}
