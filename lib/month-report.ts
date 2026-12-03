import "server-only";
import { monthLabel } from "./dates";
import { biggestExpense, categoryTotals, listBudgets, monthlyTotals } from "./expenses";
import type { ReportInput } from "./report";

/** Everything a monthly report needs, read from the database. */
export async function loadMonthReport(userId: number, month: string): Promise<ReportInput> {
  const [categories, trend, biggest, budgets] = await Promise.all([
    categoryTotals(userId, month),
    monthlyTotals(userId, month, 2),
    biggestExpense(userId, month),
    listBudgets(userId),
  ]);
  const spentBy = new Map(categories.map((c) => [c.category, c.totalPaise]));
  return {
    monthName: monthLabel(month),
    total: categories.reduce((sum, c) => sum + c.totalPaise, 0),
    count: categories.reduce((sum, c) => sum + c.count, 0),
    previousTotal: trend[0]?.totalPaise ?? 0,
    categories,
    budgets: [...budgets].map(([category, limit]) => ({ category, limit, spent: spentBy.get(category) ?? 0 })),
    biggest,
  };
}
