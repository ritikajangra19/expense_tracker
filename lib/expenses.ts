import "server-only";
import type { Category } from "./categories";
import { addMonths } from "./dates";
import { query } from "./db";
import { escapeLike, type Filters } from "./filters";
import type { ExpenseInput } from "./validation";

export type Expense = ExpenseInput & { id: number };

const COLUMNS = `id, amount_paise AS "amountPaise", description, category, spent_on::text AS "spentOn"`;

export async function listExpenses(filter: Filters & { limit?: number } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.month) {
    params.push(`${filter.month}-01`, `${addMonths(filter.month, 1)}-01`);
    where.push(`spent_on >= $${params.length - 1}::date AND spent_on < $${params.length}::date`);
  }
  if (filter.category) {
    params.push(filter.category);
    where.push(`category = $${params.length}`);
  }
  if (filter.q) {
    params.push(`%${escapeLike(filter.q)}%`);
    where.push(`description ILIKE $${params.length} ESCAPE '\\'`);
  }
  let limit = "";
  if (filter.limit) {
    params.push(filter.limit);
    limit = `LIMIT $${params.length}`;
  }
  return query<Expense>(
    `SELECT ${COLUMNS} FROM expenses
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY spent_on DESC, id DESC ${limit}`,
    params,
  );
}

export async function getExpense(id: number): Promise<Expense | undefined> {
  const rows = await query<Expense>(`SELECT ${COLUMNS} FROM expenses WHERE id = $1`, [id]);
  return rows[0];
}

export async function createExpense(e: ExpenseInput) {
  await query(
    `INSERT INTO expenses (amount_paise, description, category, spent_on) VALUES ($1, $2, $3, $4)`,
    [e.amountPaise, e.description, e.category, e.spentOn],
  );
}

/** Returns false when no expense has this id. */
export async function updateExpense(id: number, e: ExpenseInput) {
  const rows = await query(
    `UPDATE expenses SET amount_paise = $1, description = $2, category = $3, spent_on = $4
     WHERE id = $5 RETURNING id`,
    [e.amountPaise, e.description, e.category, e.spentOn, id],
  );
  return rows.length > 0;
}

export async function deleteExpense(id: number) {
  await query(`DELETE FROM expenses WHERE id = $1`, [id]);
}

export async function categoryTotals(month: string) {
  const rows = await query<{ category: Category; total: string; count: string }>(
    `SELECT category, SUM(amount_paise) AS total, COUNT(*) AS count FROM expenses
     WHERE spent_on >= $1::date AND spent_on < $2::date
     GROUP BY category ORDER BY total DESC`,
    [`${month}-01`, `${addMonths(month, 1)}-01`],
  );
  return rows.map((r) => ({ category: r.category, totalPaise: Number(r.total), count: Number(r.count) }));
}

/** Totals for the `count` months ending with `month`; empty months are zero. */
export async function monthlyTotals(month: string, count = 6) {
  const months = Array.from({ length: count }, (_, i) => addMonths(month, i - count + 1));
  const rows = await query<{ month: string; total: string }>(
    `SELECT to_char(spent_on, 'YYYY-MM') AS month, SUM(amount_paise) AS total FROM expenses
     WHERE spent_on >= $1::date AND spent_on < $2::date GROUP BY 1`,
    [`${months[0]}-01`, `${addMonths(month, 1)}-01`],
  );
  const totals = new Map(rows.map((r) => [r.month, Number(r.total)]));
  return months.map((m) => ({ month: m, totalPaise: totals.get(m) ?? 0 }));
}

export async function biggestExpense(month: string): Promise<Expense | undefined> {
  const rows = await query<Expense>(
    `SELECT ${COLUMNS} FROM expenses WHERE spent_on >= $1::date AND spent_on < $2::date
     ORDER BY amount_paise DESC, id DESC LIMIT 1`,
    [`${month}-01`, `${addMonths(month, 1)}-01`],
  );
  return rows[0];
}

export async function listBudgets() {
  const rows = await query<{ category: Category; amountPaise: number }>(
    `SELECT category, amount_paise AS "amountPaise" FROM budgets`,
  );
  return new Map(rows.map((r) => [r.category, r.amountPaise]));
}

/** Sets a limit for each category given; a null amount removes that category's limit. */
export async function saveBudgets(entries: { category: Category; amountPaise: number | null }[]) {
  for (const { category, amountPaise } of entries) {
    if (amountPaise === null) {
      await query(`DELETE FROM budgets WHERE category = $1`, [category]);
    } else {
      await query(
        `INSERT INTO budgets (category, amount_paise) VALUES ($1, $2)
         ON CONFLICT (category) DO UPDATE SET amount_paise = EXCLUDED.amount_paise`,
        [category, amountPaise],
      );
    }
  }
}
