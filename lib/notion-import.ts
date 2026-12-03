import "server-only";
import { query } from "./db";
import { notionSettings, NotionProblem, withNotion, type NotionScope } from "./notion";
import { chooseColumns, readTable, rowToExpense } from "./notion-import-map";

type Rows = { results?: Record<string, unknown>[]; has_more?: boolean };

export type ImportResult = { added: number; alreadyIn: number; skipped: number; more: boolean };

/**
 * Adds rows from a Notion table as expenses. Rows brought in before are remembered
 * (table `notion_imports`), so pressing the button again never adds them twice.
 */
export async function importFromNotion(origin: NotionScope, link: string): Promise<ImportResult> {
  return withNotion(origin, async (call) => {
    const table = readTable(await call("notion-fetch", { id: link }));
    if (!table) throw new NotionProblem("That link isn't a Notion table. Open the table in Notion and copy its link.");
    // paisa's own monthly summary table: adding its rows would count spending twice.
    const reports = await notionSettings.get<{ dataSource: string }>(origin, "reports");
    if (reports?.dataSource === table.dataSource) {
      throw new NotionProblem(
        "That's paisa's own monthly summary table. Paste the link of the Notion table where you write down your expenses.",
      );
    }
    const columns = chooseColumns(table.columns);
    if (!columns) {
      throw new NotionProblem("The table needs a name column and an amount column (a number) to bring expenses in.");
    }
    await notionSettings.set(origin, "import", link);

    const rows = await call<Rows>("notion-query-data-sources", {
      data: { mode: "rows", data_source_url: table.dataSource, limit: 100 },
    });
    const found = (rows.results ?? []).filter((r): r is Record<string, unknown> & { url: string } => typeof r.url === "string");
    const known = new Set(
      (await query<{ notion_row: string }>("SELECT notion_row FROM notion_imports WHERE notion_row = ANY($1)", [found.map((r) => r.url)])).map(
        (r) => r.notion_row,
      ),
    );

    const result: ImportResult = { added: 0, alreadyIn: 0, skipped: 0, more: Boolean(rows.has_more) };
    for (const row of found) {
      if (known.has(row.url)) {
        result.alreadyIn++;
        continue;
      }
      const expense = rowToExpense(row, columns);
      if (!expense.ok) {
        result.skipped++;
        continue;
      }
      const e = expense.value;
      const inserted = await query<{ id: number }>(
        // One statement: add the expense only if this row is new, then remember the row.
        `WITH added AS (
           INSERT INTO expenses (user_id, amount_paise, description, category, spent_on)
           SELECT $6, $1, $2, $3, $4
           WHERE NOT EXISTS (SELECT 1 FROM notion_imports WHERE notion_row = $5)
           RETURNING id
         )
         INSERT INTO notion_imports (notion_row, expense_id) SELECT $5, id FROM added RETURNING expense_id AS id`,
        [e.amountPaise, e.description, e.category, e.spentOn, row.url, origin.userId],
      );
      if (inserted.length) result.added++;
      else result.alreadyIn++;
    }
    return result;
  });
}

export async function savedImportLink(origin: NotionScope) {
  return notionSettings.get<string>(origin, "import");
}
