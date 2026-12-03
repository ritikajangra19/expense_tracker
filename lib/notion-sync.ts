import "server-only";
import { isNotionConnected, notionSettings, ToolError, withNotion, type NotionCall, type NotionScope } from "./notion";
import {
  changesFromNotion,
  fromNotionRow,
  pageKey,
  planSync,
  TABLE_SCHEMA,
  TABLE_TITLE,
  toNotionRow,
  type LocalExpense,
  type NotionRow,
} from "./notion-sync-plan";
import {
  applyToPaisa,
  beginSync,
  clearTrash,
  endSync,
  forgetNotionLinks,
  linkExpense,
  loadLocalExpenses,
  loadTrash,
  markPushed,
} from "./notion-sync-store";

// Keeps a person's expenses and their "paisa. expenses" table in Notion in step, both ways.
// Notion tools used (checked against Notion's live tool list): notion-create-database,
// notion-create-view, notion-query-data-sources in view mode (100 rows at a time with
// Notion's next_cursor), notion-create-pages, notion-update-page and notion-delete-pages
// (moves rows to Notion's Trash).
// View mode is used for reading because Notion's free plan limits rows and SQL queries per
// workspace (a few dozen per hour), while reading a saved view has no such limit.

/** `view` is a saved view of the whole table, made by paisa, used to read every row. */
export type ExpensesTable = { dataSource: string; url: string; view?: string };

/** Reading stops after this many pages of 100 rows, so a huge table can't keep the update running forever. */
const MAX_PAGES = 50;

async function createTable(scope: NotionScope, call: NotionCall): Promise<ExpensesTable> {
  const reply = await call<{ result?: string } | string>("notion-create-database", { title: TABLE_TITLE, schema: TABLE_SCHEMA });
  const text = typeof reply === "string" ? reply : (reply.result ?? "");
  const dataSource = text.match(/collection:\/\/[0-9a-f-]+/)?.[0];
  const url = text.match(/https:\/\/[\w.-]*notion\.[a-z]+\/[^\s"'<>{}]+/)?.[0];
  if (!dataSource || !url) throw new ToolError("notion-create-database", text.slice(0, 300));
  const table = { dataSource, url };
  await notionSettings.set(scope, "expenses", table);
  return table;
}

/** Adds paisa's own saved view to the table (once), to read rows through. */
async function ensureView(scope: NotionScope, call: NotionCall, table: ExpensesTable): Promise<Required<ExpensesTable>> {
  if (table.view) return table as Required<ExpensesTable>;
  const reply = await call<{ result?: string } | string>("notion-create-view", {
    data_source_id: table.dataSource,
    database_id: table.url,
    name: "All expenses",
    type: "table",
  });
  const text = typeof reply === "string" ? reply : (reply.result ?? "");
  const view = text.match(/view:\/\/[0-9a-f-]+/)?.[0];
  if (!view) throw new ToolError("notion-create-view", text.slice(0, 300));
  const withView = { ...table, view };
  await notionSettings.set(scope, "expenses", withView);
  return withView;
}

/** Reads every row of the table through its saved view, 100 at a time. */
async function readRows(call: NotionCall, view: string): Promise<{ rows: NotionRow[]; complete: boolean }> {
  const rows: NotionRow[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const reply = await call<{ results?: Record<string, unknown>[]; has_more?: boolean; next_cursor?: string }>(
      "notion-query-data-sources",
      { data: { mode: "view", view_url: view, page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) } },
    );
    for (const r of reply.results ?? []) {
      const key = typeof r.url === "string" ? pageKey(r.url) : null;
      if (key) rows.push({ page: key, lastEdited: String(r["Last edited"] ?? ""), value: fromNotionRow(r) });
    }
    if (!reply.has_more) return { rows, complete: true };
    if (!reply.next_cursor) break;
    cursor = reply.next_cursor;
  }
  // Too many rows, or no way to continue: don't treat unread rows as deleted.
  return { rows, complete: false };
}

/** The table's rows, making the table first if there isn't one (or it was deleted in Notion). */
async function openTable(scope: NotionScope, call: NotionCall) {
  const saved = await notionSettings.get<ExpensesTable>(scope, "expenses");
  if (saved) {
    try {
      const table = await ensureView(scope, call, saved);
      return { table, ...(await readRows(call, table.view)) };
    } catch (error) {
      if (!(error instanceof ToolError)) throw error;
      // Check once more before deciding the table is gone, so a passing hiccup doesn't make a second table.
      const stillThere = await call("notion-fetch", { id: saved.dataSource }).then(
        () => true,
        (e) => (e instanceof ToolError ? false : Promise.reject(e)),
      );
      if (stillThere) throw error;
      console.error("The Notion expenses table is gone; making a new one", error.details);
    }
  }
  return { table: await ensureView(scope, call, await createTable(scope, call)), rows: [] as NotionRow[], complete: true };
}

async function pushCreates(scope: NotionScope, call: NotionCall, table: ExpensesTable, expenses: LocalExpense[]) {
  for (let i = 0; i < expenses.length; i += 100) {
    const batch = expenses.slice(i, i + 100);
    const reply = await call<{ pages?: { id: string }[] }>("notion-create-pages", {
      parent: { data_source_id: table.dataSource },
      pages: batch.map((e) => ({ properties: toNotionRow(e) })),
    });
    const pages = reply.pages ?? [];
    if (pages.length !== batch.length) throw new ToolError("notion-create-pages", `made ${pages.length} of ${batch.length} rows`);
    for (const [j, e] of batch.entries()) {
      const page = pageKey(pages[j].id);
      if (page) await linkExpense(scope.userId, e.id, page, e.updatedAt);
    }
  }
}

async function pushUpdates(scope: NotionScope, call: NotionCall, expenses: LocalExpense[]) {
  for (const e of expenses) {
    await call("notion-update-page", { page_id: e.notionPage, command: "update_properties", properties: toNotionRow(e) });
    await markPushed(scope.userId, e.id, e.updatedAt);
  }
}

async function moveToTrash(scope: NotionScope, call: NotionCall, pages: string[]) {
  for (let i = 0; i < pages.length; i += 20) {
    const batch = pages.slice(i, i + 20);
    try {
      // The person deleted these expenses in paisa and confirmed it there; the confirm box says
      // the Notion row goes to Notion's Trash too.
      await call("notion-delete-pages", { page_ids: batch, user_confirmed: true });
    } catch (error) {
      // Rows already deleted in Notion can't be moved again; nothing more to do for them.
      if (!(error instanceof ToolError)) throw error;
      console.error("Moving Notion rows to Trash failed", error.details);
    }
    await clearTrash(scope.userId, batch);
  }
}

export type SyncResult = {
  /** False when nothing ran: not connected, checked recently, or another update is running. */
  ran: boolean;
  added: number;
  changed: number;
  removed: number;
  skipped: number;
  tableUrl?: string;
};

const NOTHING: SyncResult = { ran: false, added: 0, changed: 0, removed: 0, skipped: 0 };

/**
 * One full update: reads the whole Notion table, brings its changes into paisa, then writes
 * paisa's changes to Notion. `force` skips the "checked in the last 2 minutes" wait.
 */
export async function syncNotion(scope: NotionScope, { force }: { force: boolean }): Promise<SyncResult> {
  if (!(await isNotionConnected(scope))) return NOTHING;
  const state = await beginSync(scope.userId, force);
  if (!state) return NOTHING;
  let finishedTable: string | undefined;
  try {
    const result = await withNotion(scope, async (call) => {
      const { table, rows, complete } = await openTable(scope, call);
      if (state.tableDs !== table.dataSource) await forgetNotionLinks(scope.userId);

      const trash = await loadTrash(scope.userId);
      const plan = planSync(rows, await loadLocalExpenses(scope.userId), new Set(trash));
      if (!complete) {
        // Only part of the table was read: don't delete anything because it seemed missing.
        plan.deleteLocal = [];
        plan.unlink = [];
      }
      await applyToPaisa(scope.userId, plan);
      await moveToTrash(scope, call, trash);
      await pushUpdates(scope, call, plan.pushUpdate);
      // Includes expenses unlinked above, read again so they're added back to Notion now.
      const toCreate = plan.unlink.length
        ? (await loadLocalExpenses(scope.userId)).filter((e) => !e.notionPage)
        : plan.pushCreate;
      await pushCreates(scope, call, table, toCreate);
      finishedTable = table.dataSource;
      return { ran: true, ...changesFromNotion(plan), tableUrl: table.url };
    });
    return result;
  } finally {
    await endSync(scope.userId, finishedTable);
  }
}
