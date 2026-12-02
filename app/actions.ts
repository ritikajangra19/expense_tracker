"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { CATEGORIES, type Category } from "@/lib/categories";
import { createExpense, deleteExpense, saveBudgets, updateExpense } from "@/lib/expenses";
import { parseRupees } from "@/lib/money";
import { checkPassword, createSessionToken, isConfigured, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/session";
import { parseId, validateExpense } from "@/lib/validation";

export type ActionResult = { error?: string };

export async function login(_previous: ActionResult, form: FormData): Promise<ActionResult> {
  if (!isConfigured()) {
    return { error: "Login is not set up. Set APP_PASSWORD (8+ characters) and SESSION_SECRET (32+ characters)." };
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
