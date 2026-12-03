// Accounts and data separation, against a fresh in-memory database (see vitest.config.mts).
import { afterEach, describe, expect, it, vi } from "vitest";
import { query } from "../lib/db";
import {
  biggestExpense,
  categoryTotals,
  createExpense,
  deleteExpense,
  listBudgets,
  listExpenses,
  saveBudgets,
  updateExpense,
} from "../lib/expenses";
import { createUser, findUserByLogin } from "../lib/users";

const tea = { amountPaise: 2000, description: "Tea", category: "Food" as const, spentOn: "2026-12-02" };
let n = 0;
const email = () => `person${++n}@example.com`;

afterEach(() => vi.unstubAllEnvs());

describe("accounts", () => {
  it("can be created once per email, and logged into with the right password only", async () => {
    const address = email();
    const user = await createUser(` ${address.toUpperCase()} `, "a good password");
    expect(user?.email).toBe(address);
    expect(await createUser(address, "another password")).toBeNull();
    expect((await findUserByLogin(address, "a good password"))?.id).toBe(user!.id);
    expect(await findUserByLogin(address, "a wrong password")).toBeNull();
    expect(await findUserByLogin("nobody@example.com", "a good password")).toBeNull();
  });
});

describe("each person only reaches their own data", () => {
  it("for expenses, totals and budgets", async () => {
    const a = (await createUser(email(), "password one"))!;
    const b = (await createUser(email(), "password two"))!;
    await createExpense(a.id, tea);
    await saveBudgets(a.id, [{ category: "Food", amountPaise: 500000 }]);

    const [aTea] = await listExpenses(a.id);
    expect(aTea.description).toBe("Tea");
    expect(await listExpenses(b.id)).toEqual([]);
    expect(await categoryTotals(b.id, "2026-12")).toEqual([]);
    expect(await biggestExpense(b.id, "2026-12")).toBeUndefined();
    expect((await listBudgets(b.id)).size).toBe(0);

    // B can't change or delete A's expense, even knowing its id.
    expect(await updateExpense(b.id, aTea.id, { ...tea, description: "Hacked" })).toBe(false);
    await deleteExpense(b.id, aTea.id);
    expect((await listExpenses(a.id))[0].description).toBe("Tea");

    // Both can have a budget for the same category.
    await saveBudgets(b.id, [{ category: "Food", amountPaise: 100000 }]);
    expect((await listBudgets(a.id)).get("Food")).toBe(500000);
    expect((await listBudgets(b.id)).get("Food")).toBe(100000);
  });
});

describe("data from before accounts", () => {
  it("goes to the OWNER_EMAIL account only", async () => {
    await query(`INSERT INTO expenses (amount_paise, description, category, spent_on) VALUES (100, 'Old chai', 'Food', '2026-11-01')`);
    await query(`INSERT INTO notion_auth (key, value) VALUES ('https://site.test|tokens', 'x'), ('https://site.test|client', 'y')`);
    const owner = "owner@example.com";
    vi.stubEnv("OWNER_EMAIL", owner);

    const stranger = (await createUser(email(), "password three"))!;
    expect(await listExpenses(stranger.id)).toEqual([]);

    const me = (await createUser(owner, "password four"))!;
    expect((await listExpenses(me.id)).map((e) => e.description)).toEqual(["Old chai"]);
    const keys = (await query<{ key: string }>(`SELECT key FROM notion_auth WHERE key LIKE 'https://site.test|%' ORDER BY key`)).map((r) => r.key);
    expect(keys).toEqual(["https://site.test|client", `https://site.test|u${me.id}|tokens`]);
  });
});
