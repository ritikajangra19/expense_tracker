"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { CATEGORIES, type Category } from "@/lib/categories";
import { isValidMonth } from "@/lib/dates";
import { createExpense, deleteExpense, saveBudgets, updateExpense } from "@/lib/expenses";
import { AMOUNT_STYLES, parseRupees, type AmountStyle } from "@/lib/money";
import { disconnectNotion, NotionProblem, notionSettings, startNotionSignIn } from "@/lib/notion";
import { importFromNotion as importRows } from "@/lib/notion-import";
import { parseNotionLink } from "@/lib/notion-import-map";
import { saveMonthReport } from "@/lib/notion-reports";
import { notionScope } from "@/lib/origin";
import { AMOUNT_COOKIE } from "@/lib/prefs";
import { createSessionToken, isConfigured, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/session";
import { createUser, findUserByLogin } from "@/lib/users";
import { budgetProblem, checkAccountForm, parseId, validateExpense, type FieldErrors } from "@/lib/validation";

/** `fieldErrors` holds a message per form field, shown under that field. */
export type ActionResult = { error?: string; fieldErrors?: FieldErrors };

// --- Accounts

const NOT_AVAILABLE = "Signing in isn't available right now. Please try again later.";

async function startSession(userId: number) {
  (await cookies()).set(SESSION_COOKIE, createSessionToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

function accountFields(form: FormData) {
  return { email: String(form.get("email") ?? ""), password: String(form.get("password") ?? "") };
}

export async function login(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  if (!isConfigured()) {
    console.error("Login is off: set SESSION_SECRET (32+ characters).");
    return { error: NOT_AVAILABLE };
  }
  const { email, password } = accountFields(form);
  const fieldErrors = checkAccountForm(email, password, false);
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  const user = await findUserByLogin(email, password);
  if (!user) {
    // Slows down repeated guessing. The message doesn't say which part was wrong.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { error: "That email and password don't match. Please try again." };
  }
  await startSession(user.id);
  redirect("/");
}

export async function signup(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  if (!isConfigured()) {
    console.error("Sign-up is off: set SESSION_SECRET (32+ characters).");
    return { error: NOT_AVAILABLE };
  }
  const { email, password } = accountFields(form);
  const fieldErrors = checkAccountForm(email, password, true);
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  const user = await createUser(email, password);
  if (!user) return { fieldErrors: { email: "There's already an account with this email. Please log in instead." } };
  await startSession(user.id);
  redirect("/?welcome=1");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login?out=1");
}

export async function saveExpense(form: FormData): Promise<ActionResult> {
  const user = await requireAuth();
  const result = validateExpense(form);
  if (!result.ok) return { error: result.error, fieldErrors: result.fieldErrors };

  const rawId = form.get("id");
  if (rawId === null) {
    await createExpense(user.id, result.value);
  } else {
    const id = parseId(rawId);
    if (id === null || !(await updateExpense(user.id, id, result.value))) {
      return { error: "This expense no longer exists." };
    }
  }
  revalidatePath("/", "layout");
  return {};
}

export async function saveBudgetLimits(form: FormData): Promise<ActionResult> {
  const user = await requireAuth();
  const entries: { category: Category; amountPaise: number | null }[] = [];
  const fieldErrors: FieldErrors = {};
  for (const category of CATEGORIES) {
    const text = String(form.get(`budget-${category}`) ?? "").trim().replace(/,/g, "");
    const problem = budgetProblem(text);
    if (problem) fieldErrors[`budget-${category}`] = problem;
    else entries.push({ category, amountPaise: text === "" ? null : parseRupees(text) });
  }
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted budgets.", fieldErrors };
  await saveBudgets(user.id, entries);
  revalidatePath("/", "layout");
  return {};
}

export async function removeExpense(form: FormData) {
  const user = await requireAuth();
  const id = parseId(form.get("id"));
  if (id !== null) await deleteExpense(user.id, id);
  revalidatePath("/", "layout");
}

// --- Notion (through Notion's hosted MCP server)

export async function connectNotion() {
  const user = await requireAuth();
  let url: URL | null;
  try {
    url = await startNotionSignIn(await notionScope(user));
  } catch (error) {
    console.error("Starting Notion sign-in failed", error);
    redirect("/?notion=failed");
  }
  redirect(url ? url.toString() : "/?notion=connected");
}

export async function disconnectNotionAction() {
  const user = await requireAuth();
  await disconnectNotion(await notionScope(user));
  revalidatePath("/", "layout");
}

export type NotionSaveResult = { error?: string; saved?: boolean; updated?: boolean; url?: string; tableUrl?: string };

// Turns a Notion problem into a message for the screen; a lost connection refreshes the card.
function notionError(error: unknown) {
  if (error instanceof NotionProblem) {
    if (error.reconnect) revalidatePath("/", "layout");
    return error.message;
  }
  console.error("Notion action failed", error);
  return "Something went wrong. Please try again.";
}

/** Saves the month as a row in the Notion reports table, updating it if it's already there. */
export async function saveMonthToNotion(month: string): Promise<NotionSaveResult> {
  const user = await requireAuth();
  if (!isValidMonth(month)) return { error: "Choose a valid month." };
  try {
    const saved = await saveMonthReport(await notionScope(user), month);
    return { saved: true, updated: saved.updated, url: saved.pageUrl, tableUrl: saved.tableUrl };
  } catch (error) {
    return { error: notionError(error) };
  }
}

export type NotionImportResult = { error?: string; added?: number; alreadyIn?: number; skipped?: number; more?: boolean };

/** Adds new rows from a Notion table as expenses. */
export async function importFromNotion(form: FormData): Promise<NotionImportResult> {
  const user = await requireAuth();
  const link = parseNotionLink(String(form.get("link") ?? ""));
  if (!link) return { error: "Paste the link of a Notion table (Share, then Copy link)." };
  try {
    const result = await importRows(await notionScope(user), link);
    if (result.added) revalidatePath("/", "layout");
    return result;
  } catch (error) {
    return { error: notionError(error) };
  }
}

/** Turns the automatic report on the 1st of each month on or off. */
export async function setAutoMonthly(on: boolean) {
  const user = await requireAuth();
  await notionSettings.set(await notionScope(user), "auto", Boolean(on));
  revalidatePath("/", "layout");
}

// --- Settings

export async function saveAmountStyle(style: string): Promise<ActionResult> {
  await requireAuth();
  if (!AMOUNT_STYLES.includes(style as AmountStyle)) return { error: "Please pick one of the options." };
  (await cookies()).set(AMOUNT_COOKIE, style, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  revalidatePath("/", "layout");
  return {};
}
