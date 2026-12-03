// Deciding how to keep paisa and the "paisa. expenses" Notion table in step.
// Pure functions (no database, no Notion), so every rule here is unit tested.
import { CATEGORIES, type Category } from "./categories";
import { isValidDate } from "./dates";
import { MAX_PAISE } from "./money";
import { DESCRIPTION_MAX, type ExpenseInput } from "./validation";

export const TABLE_TITLE = "paisa. expenses";

// Notion select colours, in the same order as CATEGORIES.
const COLOURS = ["orange", "blue", "pink", "gray", "green", "red", "purple", "brown"];

/** The Notion table's columns. "Last edited" (kept by Notion) shows which rows changed. */
export const TABLE_SCHEMA = `CREATE TABLE ("Description" TITLE, "Amount" NUMBER FORMAT 'rupee', "Date" DATE, "Category" SELECT(${CATEGORIES.map(
  (c, i) => `'${c}':${COLOURS[i]}`,
).join(", ")}), "Last edited" LAST_EDITED_TIME)`;

/** A Notion page id (with or without dashes) or page link, as 32 lowercase letters and digits. */
export function pageKey(idOrUrl: string): string | null {
  const match = idOrUrl.toLowerCase().replace(/-/g, "").match(/[0-9a-f]{32}/g);
  return match ? match[match.length - 1] : null;
}

/** An expense as Notion row values. */
export function toNotionRow(e: ExpenseInput) {
  return {
    Description: e.description,
    Amount: e.amountPaise / 100,
    "date:Date:start": e.spentOn,
    "date:Date:is_datetime": 0,
    Category: e.category,
  };
}

/** A Notion row as an expense, or null when it isn't complete yet (no description, amount or date). */
export function fromNotionRow(row: Record<string, unknown>): ExpenseInput | null {
  const description = String(row.Description ?? "").replace(/\s+/g, " ").trim();
  if (!description || description.length > DESCRIPTION_MAX) return null;

  const amount = typeof row.Amount === "number" ? row.Amount : Number.NaN;
  const amountPaise = Math.round(amount * 100);
  if (!Number.isFinite(amountPaise) || amountPaise <= 0 || amountPaise > MAX_PAISE) return null;

  const rawDate = row["date:Date:start"];
  const spentOn = typeof rawDate === "string" ? rawDate.slice(0, 10) : "";
  if (!isValidDate(spentOn)) return null;

  const text = String(row.Category ?? "").trim().toLowerCase();
  const category: Category = CATEGORIES.find((c) => c.toLowerCase() === text) ?? "Other";
  return { amountPaise, description, category, spentOn };
}

/** One row read from Notion. */
export type NotionRow = { page: string; lastEdited: string; value: ExpenseInput | null };

/** One expense in paisa, with what paisa knows about its Notion row. */
export type LocalExpense = ExpenseInput & {
  id: number;
  notionPage: string | null;
  notionSeenAt: string | null;
  pending: boolean;
  updatedAt: string;
};

export type SyncPlan = {
  /** New rows in Notion to add to paisa. */
  insert: { value: ExpenseInput; page: string; seenAt: string }[];
  /** Expenses changed in Notion: take Notion's values. */
  updateLocal: { id: number; value: ExpenseInput; seenAt: string }[];
  /** Expenses whose Notion row is gone. */
  deleteLocal: number[];
  /** Expenses whose Notion row was touched but still matches: just remember the new time. */
  markSeen: { id: number; seenAt: string }[];
  /** Expenses not in Notion yet. */
  pushCreate: LocalExpense[];
  /** Expenses changed in paisa: write them to Notion. */
  pushUpdate: LocalExpense[];
  /** Expenses linked to a row that has gone missing, kept because too many went missing at once. */
  unlink: number[];
  /** Notion rows that can't be used yet (missing description, amount or date). */
  skipped: number;
};

const time = (iso: string | null) => (iso ? Date.parse(iso) : Number.NEGATIVE_INFINITY);

const sameValues = (a: ExpenseInput, b: ExpenseInput) =>
  a.amountPaise === b.amountPaise && a.description === b.description && a.category === b.category && a.spentOn === b.spentOn;

/**
 * Compares every Notion row with paisa's expenses and decides what to change on each side.
 * `trashed` are rows paisa is about to move to Notion's Trash: they're ignored.
 * When an expense changed on both sides, the later change wins.
 */
export function planSync(rows: NotionRow[], locals: LocalExpense[], trashed: Set<string>): SyncPlan {
  const plan: SyncPlan = { insert: [], updateLocal: [], deleteLocal: [], markSeen: [], pushCreate: [], pushUpdate: [], unlink: [], skipped: 0 };
  const byPage = new Map(locals.filter((e) => e.notionPage).map((e) => [e.notionPage!, e]));
  const inNotion = new Set<string>();

  for (const row of rows) {
    if (trashed.has(row.page) || inNotion.has(row.page)) continue;
    inNotion.add(row.page);
    const local = byPage.get(row.page);

    if (!local) {
      if (row.value) plan.insert.push({ value: row.value, page: row.page, seenAt: row.lastEdited });
      else plan.skipped++;
      continue;
    }

    const changedInNotion = time(row.lastEdited) > time(local.notionSeenAt);
    if (!changedInNotion) {
      if (local.pending) plan.pushUpdate.push(local);
    } else if (!row.value) {
      // Half-filled in Notion: leave paisa's copy alone, and write paisa's own edit if it has one.
      if (local.pending) plan.pushUpdate.push(local);
      else plan.skipped++;
    } else if (sameValues(row.value, local)) {
      plan.markSeen.push({ id: local.id, seenAt: row.lastEdited });
    } else if (local.pending && time(local.updatedAt) > time(row.lastEdited)) {
      plan.pushUpdate.push(local);
    } else {
      plan.updateLocal.push({ id: local.id, value: row.value, seenAt: row.lastEdited });
    }
  }

  const missing = locals.filter((e) => e.notionPage && !inNotion.has(e.notionPage) && !trashed.has(e.notionPage));
  const linked = locals.filter((e) => e.notionPage).length;
  // Most rows vanishing at once usually means the whole table was deleted or moved, not that
  // each expense was deleted. Keep them and add them to Notion again instead of deleting them here.
  if (missing.length >= 5 && missing.length > linked / 2) plan.unlink.push(...missing.map((e) => e.id));
  else plan.deleteLocal.push(...missing.map((e) => e.id));

  plan.pushCreate.push(...locals.filter((e) => !e.notionPage));
  return plan;
}

/** How many changes from Notion this plan brings into paisa (for the message after updating). */
export function changesFromNotion(plan: SyncPlan) {
  return { added: plan.insert.length, changed: plan.updateLocal.length, removed: plan.deleteLocal.length, skipped: plan.skipped };
}
