import "server-only";
import { CATEGORIES } from "./categories";
import { loadMonthReport } from "./month-report";
import { notionSettings, ToolError, withNotion, type NotionCall, type NotionScope } from "./notion";
import { buildReport, reportRow } from "./report";

// Notion select colours for the "Top category" column.
const COLOURS = ["orange", "blue", "pink", "gray", "green", "red", "purple", "brown"];
const TABLE_TITLE = "paisa. monthly reports";
const TABLE_SCHEMA = `CREATE TABLE ("Month" TITLE, "Month start" DATE, "Total" NUMBER FORMAT 'rupee', "Expenses" NUMBER, "Top category" SELECT(${CATEGORIES.map((c, i) => `'${c}':${COLOURS[i]}`).join(", ")}), "Over budget" CHECKBOX)`;

type ReportsTable = { dataSource: string; url: string };
type CreatedDatabase = { result?: string };
type CreatedPages = { pages?: { id: string; url: string }[] };
type Rows = { results?: Record<string, unknown>[] };
type SavedRow = { table: string; page: string };

async function createTable(origin: NotionScope, call: NotionCall): Promise<ReportsTable> {
  const reply = await call<CreatedDatabase | string>("notion-create-database", { title: TABLE_TITLE, schema: TABLE_SCHEMA });
  const text = typeof reply === "string" ? reply : (reply.result ?? "");
  const dataSource = text.match(/collection:\/\/[0-9a-f-]+/)?.[0];
  const url = text.match(/https:\/\/[\w.-]*notion\.[a-z]+\/[^\s"'<>{}]+/)?.[0];
  if (!dataSource || !url) throw new ToolError("notion-create-database", text.slice(0, 300));
  const table = { dataSource, url };
  await notionSettings.set(origin, "reports", table);
  return table;
}

/** Finds the month's row: our saved id first, then by the Month column (if the saved id was lost). */
async function findRow(origin: NotionScope, call: NotionCall, table: ReportsTable, month: string, monthName: string) {
  // Saved ids belong to one table; ignore them if the table was replaced.
  const saved = await notionSettings.get<SavedRow>(origin, `report:${month}`);
  if (saved?.table === table.dataSource) return saved.page;
  const rows = await call<Rows>("notion-query-data-sources", { data: { mode: "rows", data_source_url: table.dataSource, limit: 100 } });
  const match = rows.results?.find((r) => r.Month === monthName);
  return typeof match?.url === "string" ? match.url : undefined;
}

export type SavedReport = { pageUrl: string; tableUrl: string; updated: boolean };

/**
 * Saves a month's report as a row in the "paisa. monthly reports" table in Notion.
 * Saving the same month again updates that row instead of adding another.
 */
export async function saveMonthReport(origin: NotionScope, month: string): Promise<SavedReport> {
  const report = await loadMonthReport(origin.userId, month);
  const properties = reportRow(report, month);
  const content = buildReport(report);

  return withNotion(origin, async (call) => {
    let table = (await notionSettings.get<ReportsTable>(origin, "reports")) ?? (await createTable(origin, call));

    const existing = await findRow(origin, call, table, month, report.monthName).catch(() => undefined);
    if (existing) {
      try {
        await call("notion-update-page", { page_id: existing, command: "update_properties", properties });
        await call("notion-update-page", { page_id: existing, command: "replace_content", new_str: content });
        const pageUrl = existing.startsWith("http") ? existing : `https://www.notion.so/${existing.replace(/-/g, "")}`;
        await notionSettings.set(origin, `report:${month}`, { table: table.dataSource, page: existing } satisfies SavedRow);
        return { pageUrl, tableUrl: table.url, updated: true };
      } catch (error) {
        // The row was probably deleted in Notion; add a fresh one below.
        console.error("Updating the Notion report row failed; adding a new row", error);
      }
    }

    const create = () =>
      call<CreatedPages>("notion-create-pages", {
        parent: { data_source_id: table.dataSource },
        pages: [{ properties, content }],
      });
    let created: CreatedPages;
    try {
      created = await create();
    } catch (error) {
      // The table may have been deleted in Notion: make a new one once and try again.
      console.error("Adding to the Notion reports table failed; making a new table", error);
      table = await createTable(origin, call);
      created = await create();
    }
    const page = created.pages?.[0];
    if (!page) throw new ToolError("notion-create-pages", JSON.stringify(created).slice(0, 300));
    await notionSettings.set(origin, `report:${month}`, { table: table.dataSource, page: page.id } satisfies SavedRow);
    return { pageUrl: page.url, tableUrl: table.url, updated: false };
  });
}
