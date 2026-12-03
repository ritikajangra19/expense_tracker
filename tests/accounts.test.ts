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
import {
  applyToPaisa,
  beginSync,
  clearTrash,
  endSync,
  linkExpense,
  loadLocalExpenses,
  loadTrash,
  markPushed,
} from "../lib/notion-sync-store";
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

describe("keeping expenses in step with Notion", () => {
  it("never reaches another person's expenses or Notion rows", async () => {
    const a = (await createUser(email(), "password five"))!;
    const b = (await createUser(email(), "password six"))!;
    await createExpense(a.id, tea);
    const [aTea] = await loadLocalExpenses(a.id);
    expect(aTea.pending).toBe(true);
    await linkExpense(a.id, aTea.id, "aaaa", aTea.updatedAt);
    expect(await loadLocalExpenses(b.id)).toEqual([]);

    // B's update can't change, unlink or delete A's expense, even with its id.
    const otherValue = { ...tea, description: "Hacked" };
    await applyToPaisa(b.id, {
      insert: [], markSeen: [], pushCreate: [], pushUpdate: [], skipped: 0,
      updateLocal: [{ id: aTea.id, value: otherValue, seenAt: "2026-12-03T00:00:00Z" }],
      unlink: [aTea.id],
      deleteLocal: [aTea.id],
    });
    await markPushed(b.id, aTea.id, aTea.updatedAt);
    await linkExpense(b.id, aTea.id, "bbbb", aTea.updatedAt);
    const [still] = await loadLocalExpenses(a.id);
    expect(still).toMatchObject({ description: "Tea", notionPage: "aaaa", pending: false });

    // B deleting A's expense neither deletes it nor queues A's Notion row for Trash.
    await deleteExpense(b.id, aTea.id);
    expect(await loadTrash(b.id)).toEqual([]);
    expect(await loadTrash(a.id)).toEqual([]);
    await deleteExpense(a.id, aTea.id);
    expect(await loadTrash(a.id)).toEqual(["aaaa"]);
    await clearTrash(b.id, ["aaaa"]);
    expect(await loadTrash(a.id)).toEqual(["aaaa"]);

    // Each person has their own update lock and timer.
    expect(await beginSync(a.id, false)).not.toBeNull();
    expect(await beginSync(a.id, true)).toBeNull();
    expect(await beginSync(b.id, false)).not.toBeNull();
    await endSync(a.id, "collection://a");
    expect(await beginSync(a.id, false)).toBeNull();
    expect(await beginSync(a.id, true)).toEqual({ tableDs: "collection://a" });
  });

  it("marks paisa's own edits to be written to Notion", async () => {
    const a = (await createUser(email(), "password seven"))!;
    await createExpense(a.id, tea);
    const [mine] = await loadLocalExpenses(a.id);
    await markPushed(a.id, mine.id, mine.updatedAt);
    expect((await loadLocalExpenses(a.id))[0].pending).toBe(false);
    await updateExpense(a.id, mine.id, { ...tea, amountPaise: 2500 });
    expect((await loadLocalExpenses(a.id))[0]).toMatchObject({ pending: true, amountPaise: 2500 });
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
