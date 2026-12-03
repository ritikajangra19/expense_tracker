// Turns a Notion table into expenses. Pure functions, so they can be unit tested.
import { CATEGORIES, type Category } from "./categories";
import { isValidDate } from "./dates";
import { parseRupees } from "./money";
import type { ExpenseInput } from "./validation";

export type Column = { name: string; type: string };
export type Columns = { description: string; amount: string; date?: string; category?: string };

/** Accepts a Notion link or a bare page id; anything else is refused. */
export function parseNotionLink(input: string) {
  const text = input.trim();
  if (/^[0-9a-f]{32}$/i.test(text.replace(/-/g, ""))) return text;
  try {
    const url = new URL(text);
    const notionHost = /(^|\.)notion\.(so|com|site)$/.test(url.hostname);
    return url.protocol === "https:" && notionHost ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Reads the data source address and its columns from a `notion-fetch` reply. */
export function readTable(reply: unknown) {
  const text =
    typeof reply === "string" ? reply : typeof (reply as { text?: unknown })?.text === "string" ? (reply as { text: string }).text : JSON.stringify(reply ?? "");
  const dataSource = text.match(/collection:\/\/[0-9a-f-]+/)?.[0];
  const state = text.match(/<data-source-state>\s*([\s\S]*?)\s*<\/data-source-state>/)?.[1];
  let columns: Column[] = [];
  try {
    const schema = (JSON.parse(state ?? "{}") as { schema?: Record<string, { name?: string; type?: string }> }).schema ?? {};
    columns = Object.entries(schema).map(([key, value]) => ({ name: value.name ?? key, type: value.type ?? "" }));
  } catch {
    columns = [];
  }
  return dataSource ? { dataSource, columns } : null;
}

function pick(columns: Column[], types: string[], preferred: RegExp) {
  const fitting = columns.filter((c) => types.includes(c.type));
  return (fitting.find((c) => preferred.test(c.name)) ?? fitting[0])?.name;
}

/** Chooses which columns hold the description, amount, date and category. */
export function chooseColumns(columns: Column[]): Columns | null {
  const description = pick(columns, ["title"], /./);
  const amount =
    pick(columns, ["number"], /amount|price|cost|spent|total|rupee|₹|rs|inr/i) ??
    pick(columns.filter((c) => /amount|price|cost|spent|rupee|₹|rs|inr/i.test(c.name)), ["text", "rich_text"], /./);
  if (!description || !amount) return null;
  return {
    description,
    amount,
    date: pick(columns, ["date", "created_time"], /date|day|when|spent|paid/i),
    category: pick(columns, ["select", "multi_select", "status", "text", "rich_text"], /categor|type|tag|kind/i),
  };
}

function toCategory(value: unknown): Category {
  const text = (Array.isArray(value) ? value[0] : value)?.toString().trim().toLowerCase() ?? "";
  return CATEGORIES.find((c) => c.toLowerCase() === text) ?? "Other";
}

/** One Notion row as an expense, or the reason it can't be used. */
export function rowToExpense(row: Record<string, unknown>, columns: Columns): { ok: true; value: ExpenseInput } | { ok: false } {
  const description = String(row[columns.description] ?? "").replace(/\s+/g, " ").trim();
  if (!description || description.length > 200) return { ok: false };

  const rawAmount = row[columns.amount];
  const amountPaise =
    typeof rawAmount === "number" ? (rawAmount > 0 && rawAmount <= 10_000_000 ? Math.round(rawAmount * 100) : null) : parseRupees(String(rawAmount ?? ""));
  if (!amountPaise) return { ok: false };

  const rawDate = columns.date ? (row[`date:${columns.date}:start`] ?? row[columns.date]) : undefined;
  const spentOn = typeof rawDate === "string" ? rawDate.slice(0, 10) : "";
  if (!isValidDate(spentOn)) return { ok: false };

  const category = columns.category ? toCategory(row[columns.category]) : "Other";
  return { ok: true, value: { amountPaise, description, category, spentOn } };
}
