"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { CATEGORIES, type Category } from "@/lib/categories";
import { isValidMonth, monthLabel } from "@/lib/dates";
import {
  biggestExpense,
  categoryTotals,
  createExpense,
  deleteExpense,
  listBudgets,
  monthlyTotals,
  saveBudgets,
  updateExpense,
} from "@/lib/expenses";
import { parseRupees } from "@/lib/money";
import { createNotionPage, disconnectNotion, startNotionSignIn } from "@/lib/notion";
import { requestOrigin } from "@/lib/origin";
import { buildReport, reportTitle } from "@/lib/report";
import { checkPassword, createSessionToken, isConfigured, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/session";
import { parseId, validateExpense } from "@/lib/validation";

export type ActionResult = { error?: string };

export async function login(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  if (!isConfigured()) {
    console.error("Login is off: set APP_PASSWORD (8+ characters) and SESSION_SECRET (32+ characters).");
    return { error: "Login isn't available right now. Please try again later." };
  }
  if (!checkPassword(String(form.get("password") ?? ""))) {
    // Slows down repeated guessing.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { error: "Wrong password." };
  }
  (await cookies()).set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function saveExpense(form: FormData): Promise<ActionResult> {
  await requireAuth();
  const result = validateExpense(form);
  if (!result.ok) return { error: result.error };

  const rawId = form.get("id");
  if (rawId === null) {
    await createExpense(result.value);
  } else {
    const id = parseId(rawId);
    if (id === null || !(await updateExpense(id, result.value))) {
      return { error: "This expense no longer exists." };
    }
  }
  revalidatePath("/", "layout");
  return {};
}

export async function saveBudgetLimits(form: FormData): Promise<ActionResult> {
  await requireAuth();
  const entries: { category: Category; amountPaise: number | null }[] = [];
  for (const category of CATEGORIES) {
    const text = String(form.get(`budget-${category}`) ?? "").trim();
    if (text === "") {
      entries.push({ category, amountPaise: null });
      continue;
    }
    const amountPaise = parseRupees(text);
    if (amountPaise === null) return { error: `${category}: enter an amount above 0, or leave it empty for no limit.` };
    entries.push({ category, amountPaise });
  }
  await saveBudgets(entries);
  revalidatePath("/", "layout");
  return {};
}

export async function removeExpense(form: FormData) {
  await requireAuth();
  const id = parseId(form.get("id"));
  if (id !== null) await deleteExpense(id);
  revalidatePath("/", "layout");
}

// --- Notion (through Notion's hosted MCP server)

export async function connectNotion() {
  await requireAuth();
  let url: URL | null;
  try {
    url = await startNotionSignIn(await requestOrigin());
  } catch (error) {
    console.error("Starting Notion sign-in failed", error);
    redirect("/?notion=failed");
  }
  redirect(url ? url.toString() : "/?notion=connected");
}

export async function disconnectNotionAction() {
  await requireAuth();
  await disconnectNotion(await requestOrigin());
  revalidatePath("/", "layout");
}

export type NotionSaveResult = { error?: string; saved?: boolean; url?: string };

export async function saveMonthToNotion(month: string): Promise<NotionSaveResult> {
  await requireAuth();
  if (!isValidMonth(month)) return { error: "Choose a valid month." };

  const [categories, trend, biggest, budgets] = await Promise.all([
    categoryTotals(month),
    monthlyTotals(month, 2),
    biggestExpense(month),
    listBudgets(),
  ]);
  const total = categories.reduce((sum, c) => sum + c.totalPaise, 0);
  const spentBy = new Map(categories.map((c) => [c.category, c.totalPaise]));
  const markdown = buildReport({
    monthName: monthLabel(month),
    total,
    count: categories.reduce((sum, c) => sum + c.count, 0),
    previousTotal: trend[0]?.totalPaise ?? 0,
    categories,
    budgets: [...budgets].map(([category, limit]) => ({ category, limit, spent: spentBy.get(category) ?? 0 })),
    biggest,
  });

  const result = await createNotionPage(await requestOrigin(), reportTitle(monthLabel(month)), markdown);
  if (!result.ok) {
    if (result.reconnect) revalidatePath("/", "layout");
    return { error: result.error };
  }
  return { saved: true, url: result.url };
}
