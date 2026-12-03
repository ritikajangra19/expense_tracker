// Builds the monthly report saved to Notion. Pure, so it can be unit tested.
import { formatINR } from "./money";

export type ReportInput = {
  monthName: string;
  total: number;
  count: number;
  previousTotal: number;
  categories: { category: string; totalPaise: number; count: number }[];
  budgets: { category: string; limit: number; spent: number }[];
  biggest?: { description: string; amountPaise: number; spentOn: string };
};

// Keeps user text from being read as Markdown (headings, links, tables).
function plain(text: string) {
  return text.replace(/[\\`*_[\]#|<>~]/g, (c) => "\\" + c).replace(/\s+/g, " ").trim();
}

export function buildReport(r: ReportInput) {
  const lines = [`Total spent: **${formatINR(r.total)}** across ${r.count} ${r.count === 1 ? "expense" : "expenses"}.`];
  if (r.previousTotal > 0) {
    const change = Math.round(((r.total - r.previousTotal) / r.previousTotal) * 100);
    lines.push(change === 0 ? "The same as last month." : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than last month (${formatINR(r.previousTotal)}).`);
  }
  if (r.biggest) lines.push(`Biggest expense: ${plain(r.biggest.description)}, ${formatINR(r.biggest.amountPaise)} on ${r.biggest.spentOn}.`);

  lines.push("", "## By category");
  if (r.categories.length === 0) lines.push("No expenses this month.");
  for (const c of r.categories) {
    const share = r.total > 0 ? Math.round((c.totalPaise / r.total) * 100) : 0;
    lines.push(`- ${c.category}: ${formatINR(c.totalPaise)} (${share}%, ${c.count} ${c.count === 1 ? "expense" : "expenses"})`);
  }

  if (r.budgets.length) {
    lines.push("", "## Budgets");
    for (const b of r.budgets) {
      const status = b.spent > b.limit ? `over by ${formatINR(b.spent - b.limit)}` : `${formatINR(b.limit - b.spent)} left`;
      lines.push(`- ${b.category}: ${formatINR(b.spent)} of ${formatINR(b.limit)}, ${status}`);
    }
  }

  lines.push("", "_Saved from the paisa. expense tracker._");
  return lines.join("\n");
}

/** The month's row in the Notion reports table: column name -> value, in Notion's format. */
export function reportRow(r: ReportInput, month: string) {
  return {
    Month: r.monthName,
    "date:Month start:start": `${month}-01`,
    "date:Month start:is_datetime": 0,
    Total: r.total / 100,
    Expenses: r.count,
    "Top category": r.categories[0]?.category ?? null,
    "Over budget": r.budgets.some((b) => b.spent > b.limit) ? "__YES__" : "__NO__",
  };
}
