import "server-only";
import type { Category } from "./categories";
import { addMonths } from "./dates";
import { query } from "./db";
import { escapeLike, type Filters } from "./filters";
import type { ExpenseInput } from "./validation";

// Every function takes the signed-in person's id first and only ever touches their rows.

export type Expense = ExpenseInput & { id: number };

const COLUMNS = `id, amount_paise AS "amountPaise", description, category, spent_on::text AS "spentOn"`;

function monthRange(month: string) {
  return [`${month}-01`, `${addMonths(month, 1)}-01`];
}

export async function listExpenses(userId: number, filter: Filters & { limit?: number } = {}) {
  const params: unknown[] = [userId];
  const where = ["user_id = $1"];
  if (filter.month) {
    params.push(...monthRange(filter.month));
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
    `SELECT ${COLUMNS} FROM expenses WHERE ${where.join(" AND ")}
     ORDER BY spent_on DESC, id DESC ${limit}`,
    params,
  );
}

export async function createExpense(userId: number, e: ExpenseInput) {
  await query(
    `INSERT INTO expenses (user_id, amount_paise, description, category, spent_on) VALUES ($1, $2, $3, $4, $5)`,
    [userId, e.amountPaise, e.description, e.category, e.spentOn],
  );
}

/** Returns false when this person has no expense with this id. The change is then written to Notion. */
export async function updateExpense(userId: number, id: number, e: ExpenseInput) {
  const rows = await query(
    `UPDATE expenses SET amount_paise = $1, description = $2, category = $3, spent_on = $4,
       updated_at = now(), notion_pending = true
     WHERE id = $5 AND user_id = $6 RETURNING id`,
    [e.amountPaise, e.description, e.category, e.spentOn, id, userId],
  );
  return rows.length > 0;
}

/** Deletes the expense. If it has a Notion row, that row is noted to be moved to Notion's Trash. */
export async function deleteExpense(userId: number, id: number) {
  await query(
    `WITH gone AS (DELETE FROM expenses WHERE id = $1 AND user_id = $2 RETURNING notion_page)
     INSERT INTO notion_trash (user_id, page_id)
     SELECT $2, notion_page FROM gone WHERE notion_page IS NOT NULL ON CONFLICT DO NOTHING`,
    [id, userId],
  );
}

export async function categoryTotals(userId: number, month: string) {
  const rows = await query<{ category: Category; total: string; count: string }>(
    `SELECT category, SUM(amount_paise) AS total, COUNT(*) AS count FROM expenses
     WHERE user_id = $1 AND spent_on >= $2::date AND spent_on < $3::date
     GROUP BY category ORDER BY total DESC`,
    [userId, ...monthRange(month)],
  );
  return rows.map((r) => ({ category: r.category, totalPaise: Number(r.total), count: Number(r.count) }));
}

/** Totals for the `count` months ending with `month`; empty months are zero. */
export async function monthlyTotals(userId: number, month: string, count = 6) {
  const months = Array.from({ length: count }, (_, i) => addMonths(month, i - count + 1));
  const rows = await query<{ month: string; total: string }>(
    `SELECT to_char(spent_on, 'YYYY-MM') AS month, SUM(amount_paise) AS total FROM expenses
     WHERE user_id = $1 AND spent_on >= $2::date AND spent_on < $3::date GROUP BY 1`,
    [userId, `${months[0]}-01`, `${addMonths(month, 1)}-01`],
  );
  const totals = new Map(rows.map((r) => [r.month, Number(r.total)]));
  return months.map((m) => ({ month: m, totalPaise: totals.get(m) ?? 0 }));
}

export async function biggestExpense(userId: number, month: string): Promise<Expense | undefined> {
  const rows = await query<Expense>(
    `SELECT ${COLUMNS} FROM expenses WHERE user_id = $1 AND spent_on >= $2::date AND spent_on < $3::date
     ORDER BY amount_paise DESC, id DESC LIMIT 1`,
    [userId, ...monthRange(month)],
  );
  return rows[0];
}

export async function listBudgets(userId: number) {
  const rows = await query<{ category: Category; amountPaise: number }>(
    `SELECT category, amount_paise AS "amountPaise" FROM budgets WHERE user_id = $1`,
    [userId],
  );
  return new Map(rows.map((r) => [r.category, r.amountPaise]));
}

/** Sets a limit for each category given; a null amount removes that category's limit. */
export async function saveBudgets(userId: number, entries: { category: Category; amountPaise: number | null }[]) {
  for (const { category, amountPaise } of entries) {
    if (amountPaise === null) {
      await query(`DELETE FROM budgets WHERE user_id = $1 AND category = $2`, [userId, category]);
    } else {
      await query(
        `INSERT INTO budgets (user_id, category, amount_paise) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, category) DO UPDATE SET amount_paise = EXCLUDED.amount_paise`,
        [userId, category, amountPaise],
      );
    }
  }
}
