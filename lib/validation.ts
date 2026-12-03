// Form checks shared by the browser (instant messages under each field) and the server
// (the final word). Messages are written for people, not for developers.
import { isCategory, type Category } from "./categories";
import { isValidDate } from "./dates";
import { MAX_PAISE, parseRupees } from "./money";

export type ExpenseInput = {
  amountPaise: number;
  description: string;
  category: Category;
  spentOn: string;
};

export type ExpenseField = "description" | "amount" | "spentOn" | "category";
export type FieldErrors<F extends string = string> = Partial<Record<F, string>>;

export type ValidationResult =
  | { ok: true; value: ExpenseInput }
  | { ok: false; error: string; fieldErrors: FieldErrors<ExpenseField> };

export const DESCRIPTION_MAX = 200;

/** What's wrong with a typed rupee amount, or null if it's fine. */
export function amountProblem(input: string): string | null {
  const text = input.trim().replace(/,/g, "");
  if (!text) return "Please enter an amount.";
  if (!/^\d*\.?\d*$/.test(text) || text === ".") return "Use numbers only, like 250 or 250.50.";
  if ((text.split(".")[1] ?? "").length > 2) return "Use at most 2 digits after the dot, like 250.50.";
  const paise = parseRupees(text);
  if (paise === null) {
    return Number(text) > MAX_PAISE / 100 ? "The amount can be at most ₹1,00,00,000." : "The amount must be more than ₹0.";
  }
  return null;
}

export function descriptionProblem(input: string): string | null {
  const text = input.trim();
  if (!text) return "Please say what you spent on, like \"Lunch\" or \"Uber to office\".";
  if (text.length > DESCRIPTION_MAX) return `Keep it under ${DESCRIPTION_MAX} characters (now ${text.length}).`;
  return null;
}

export function dateProblem(input: string): string | null {
  if (!input) return "Please pick a date.";
  if (!isValidDate(input)) return "Please pick a date from the calendar.";
  return null;
}

/** Checks every expense field at once, so all problems show together. */
export function checkExpense(fields: Record<ExpenseField, string>): ValidationResult {
  const fieldErrors: FieldErrors<ExpenseField> = {};
  const description = descriptionProblem(fields.description);
  const amount = amountProblem(fields.amount);
  const date = dateProblem(fields.spentOn.trim());
  if (description) fieldErrors.description = description;
  if (amount) fieldErrors.amount = amount;
  if (date) fieldErrors.spentOn = date;
  if (!isCategory(fields.category.trim())) fieldErrors.category = "Please choose a category.";

  const problems = Object.values(fieldErrors);
  if (problems.length) {
    return { ok: false, error: problems.length === 1 ? problems[0]! : "Please fix the highlighted fields.", fieldErrors };
  }
  return {
    ok: true,
    value: {
      amountPaise: parseRupees(fields.amount.trim().replace(/,/g, ""))!,
      description: fields.description.trim(),
      category: fields.category.trim() as Category,
      spentOn: fields.spentOn.trim(),
    },
  };
}

export function validateExpense(form: FormData): ValidationResult {
  const text = (name: string) => String(form.get(name) ?? "");
  return checkExpense({
    description: text("description"),
    amount: text("amount"),
    spentOn: text("spentOn"),
    category: text("category"),
  });
}

/** A budget box may be empty (no limit); otherwise it must be a proper amount. */
export function budgetProblem(input: string): string | null {
  return input.trim() === "" ? null : amountProblem(input);
}

/** The Notion table link box: `isLink` is parseNotionLink's verdict. */
export function notionLinkProblem(input: string, isLink: boolean): string | null {
  if (!input.trim()) return "Please paste the link of your Notion table.";
  if (!isLink) return "This doesn't look like a Notion link. In Notion, open the table, click Share, then Copy link.";
  return null;
}

// --- Accounts

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export type AccountField = "email" | "password";

export function emailProblem(input: string): string | null {
  const text = input.trim();
  if (!text) return "Please enter your email.";
  if (text.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
    return "That doesn't look like an email address, like name@example.com.";
  }
  return null;
}

/** For choosing a password when creating an account. */
export function newPasswordProblem(input: string): string | null {
  if (!input) return "Please choose a password.";
  if (input.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (input.length > PASSWORD_MAX) return `Keep it under ${PASSWORD_MAX} characters.`;
  return null;
}

/** Checks the sign-up or login form. `isNew` is true when creating an account. */
export function checkAccountForm(email: string, password: string, isNew: boolean): FieldErrors<AccountField> {
  const errors: FieldErrors<AccountField> = {};
  const emailIssue = emailProblem(email);
  const passwordIssue = isNew ? newPasswordProblem(password) : password ? null : "Please enter your password.";
  if (emailIssue) errors.email = emailIssue;
  if (passwordIssue) errors.password = passwordIssue;
  return errors;
}

export function parseId(value: unknown): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null;
}
