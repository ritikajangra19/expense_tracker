import { isCategory, type Category } from "./categories";
import { isValidDate } from "./dates";
import { parseRupees } from "./money";

export type ExpenseInput = {
  amountPaise: number;
  description: string;
  category: Category;
  spentOn: string;
};

export type ValidationResult = { ok: true; value: ExpenseInput } | { ok: false; error: string };

export function validateExpense(form: FormData): ValidationResult {
  const text = (name: string) => String(form.get(name) ?? "").trim();

  const amountPaise = parseRupees(text("amount"));
  if (amountPaise === null) {
    return { ok: false, error: "Enter an amount above 0 and up to 1 crore, with at most 2 decimals." };
  }
  const description = text("description");
  if (description.length < 1 || description.length > 200) {
    return { ok: false, error: "Enter a description of up to 200 characters." };
  }
  const category = text("category");
  if (!isCategory(category)) return { ok: false, error: "Choose a category." };
  const spentOn = text("spentOn");
  if (!isValidDate(spentOn)) return { ok: false, error: "Enter a valid date." };

  return { ok: true, value: { amountPaise, description, category, spentOn } };
}

export function parseId(value: unknown): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null;
}
