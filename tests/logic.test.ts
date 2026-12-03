import { afterEach, describe, expect, it, vi } from "vitest";
import { pickCategory } from "../lib/categorize";
import { csvCell, expensesToCsv } from "../lib/csv";
import { addMonths, isValidDate, todayIST } from "../lib/dates";
import { escapeLike, parseFilters } from "../lib/filters";
import { formatINR, parseRupees, paiseToInput } from "../lib/money";
import { hashPassword, verifyPassword } from "../lib/password";
import { createSessionToken, isConfigured, SESSION_SECONDS, verifySessionToken } from "../lib/session";
import { amountProblem, budgetProblem, checkAccountForm, validateExpense } from "../lib/validation";

describe("money", () => {
  it("converts rupees to paise exactly", () => {
    expect(parseRupees("1,250.5")).toBe(125050);
    expect(parseRupees("0.29")).toBe(29);
    expect(paiseToInput(125050)).toBe("1250.50");
  });
  it("rejects invalid amounts", () => {
    for (const bad of ["", "0", "-5", "1.234", "abc", "1e3", "10000001"]) expect(parseRupees(bad)).toBeNull();
  });
});

describe("dates", () => {
  it("uses Indian time", () => {
    expect(todayIST(new Date("2026-03-31T20:00:00Z"))).toBe("2026-04-01");
  });
  it("validates and shifts", () => {
    expect(isValidDate("2026-02-29")).toBe(false);
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});

describe("validation", () => {
  const form = (over: Record<string, string> = {}) => {
    const data = new FormData();
    const fields = { amount: "99", description: " Tea ", category: "Food", spentOn: "2026-05-01", ...over };
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    return data;
  };
  it("accepts a good expense", () => {
    expect(validateExpense(form())).toEqual({
      ok: true,
      value: { amountPaise: 9900, description: "Tea", category: "Food", spentOn: "2026-05-01" },
    });
  });
  it("rejects bad fields", () => {
    const bad: Record<string, string>[] = [{ amount: "x" }, { description: " " }, { category: "Pets" }, { spentOn: "soon" }];
    for (const fields of bad) expect(validateExpense(form(fields)).ok).toBe(false);
  });
  it("names every wrong field at once, in plain words", () => {
    const result = validateExpense(form({ amount: "", description: "", spentOn: "" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors).sort()).toEqual(["amount", "description", "spentOn"]);
    expect(result.error).toBe("Please fix the highlighted fields.");
  });
  it("explains what's wrong with an amount", () => {
    expect(amountProblem("")).toBe("Please enter an amount.");
    expect(amountProblem("abc")).toMatch(/numbers only/);
    expect(amountProblem("1.234")).toMatch(/2 digits/);
    expect(amountProblem("0")).toMatch(/more than ₹0/);
    expect(amountProblem("20000000")).toMatch(/at most/);
    expect(amountProblem("1,250.50")).toBeNull();
    expect(budgetProblem("")).toBeNull();
    expect(budgetProblem("-5")).toMatch(/numbers only/);
  });
});

describe("session", () => {
  afterEach(() => vi.unstubAllEnvs());
  const setup = (secret = "x".repeat(32)) => vi.stubEnv("SESSION_SECRET", secret);
  it("names the signed-in person and expires", () => {
    setup();
    const token = createSessionToken(7, 0);
    expect(verifySessionToken(token, 1000)).toBe(7);
    expect(verifySessionToken(token, (SESSION_SECONDS + 1) * 1000)).toBeNull();
    expect(verifySessionToken(undefined)).toBeNull();
  });
  it("can't be changed to another person", () => {
    setup();
    const [, expires, signature] = createSessionToken(7, 0).split(".");
    expect(verifySessionToken(`8.${expires}.${signature}`, 1000)).toBeNull();
    expect(verifySessionToken(`7.${Number(expires) + 999}.${signature}`, 1000)).toBeNull();
  });
  it("logs everyone out when the secret changes, and fails closed without one", () => {
    setup();
    const token = createSessionToken(7, 0);
    setup("y".repeat(32));
    expect(verifySessionToken(token, 1000)).toBeNull();
    setup("short");
    expect(isConfigured()).toBe(false);
    expect(verifySessionToken(token, 1000)).toBeNull();
  });
});

describe("passwords", () => {
  it("are stored as salted hashes and checked exactly", async () => {
    const stored = await hashPassword("correct horse");
    expect(stored).not.toContain("correct horse");
    expect(stored).not.toBe(await hashPassword("correct horse"));
    expect(await verifyPassword("correct horse", stored)).toBe(true);
    expect(await verifyPassword("correct hors", stored)).toBe(false);
    expect(await verifyPassword("anything", "not-a-hash")).toBe(false);
  });
});

describe("account form checks", () => {
  it("explain what's missing in plain words", () => {
    expect(checkAccountForm("", "", true)).toEqual({ email: "Please enter your email.", password: "Please choose a password." });
    expect(checkAccountForm("name@", "short", true).email).toMatch(/name@example.com/);
    expect(checkAccountForm("a@b.co", "short", true).password).toMatch(/at least 8/);
    expect(checkAccountForm("a@b.co", "short", false)).toEqual({});
    expect(checkAccountForm(" A@B.co ", "long enough", true)).toEqual({});
  });
});

describe("csv export", () => {
  it("quotes cells and blocks spreadsheet formulas", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("lunch")).toBe("lunch");
  });
  it("writes one line per expense", () => {
    const csv = expensesToCsv([{ spentOn: "2026-05-01", description: "Tea", category: "Food", amountPaise: 9900 }]);
    expect(csv).toBe("﻿Date,Description,Category,Amount (INR)\r\n2026-05-01,Tea,Food,99.00\r\n");
  });
});

describe("filters", () => {
  it("keeps good values and drops bad ones", () => {
    expect(parseFilters({ month: "2026-05", category: "Food", q: "  uber " })).toEqual({
      month: "2026-05",
      category: "Food",
      q: "uber",
    });
    expect(parseFilters({ month: "2026-13", category: "Pets", q: "  " })).toEqual({
      month: undefined,
      category: undefined,
      q: undefined,
    });
  });
  it("matches % and _ literally in search", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  });
});

describe("categorizer", () => {
  const examples = [
    { category: "Food" as const, vector: [1, 0] },
    { category: "Bills" as const, vector: [0, 1] },
  ];
  it("picks the closest category or Other", () => {
    expect(pickCategory([0.9, 0.1], examples)).toBe("Food");
    expect(pickCategory([0.1, 0.2], examples)).toBe("Other");
  });
});

import { fromNotionRow, pageKey, planSync, TABLE_SCHEMA, toNotionRow, type LocalExpense, type NotionRow } from "../lib/notion-sync-plan";

describe("notion table rows", () => {
  it("writes and reads an expense the same way", () => {
    const tea = { amountPaise: 2050, description: "Chai", category: "Food" as const, spentOn: "2026-12-02" };
    expect(toNotionRow(tea)).toEqual({ Description: "Chai", Amount: 20.5, "date:Date:start": "2026-12-02", "date:Date:is_datetime": 0, Category: "Food" });
    expect(fromNotionRow(toNotionRow(tea))).toEqual(tea);
  });

  it("refuses half-filled rows and tidies the rest", () => {
    const row = { Description: " Chai ", Amount: 20.5, "date:Date:start": "2026-12-02T10:00:00.000+05:30", Category: "food" };
    expect(fromNotionRow(row)).toEqual({ amountPaise: 2050, description: "Chai", category: "Food", spentOn: "2026-12-02" });
    expect(fromNotionRow({ ...row, Category: "Gifts" })?.category).toBe("Other");
    expect(fromNotionRow({ ...row, Category: undefined })?.category).toBe("Other");
    expect(fromNotionRow({ ...row, Description: "" })).toBeNull();
    expect(fromNotionRow({ ...row, Amount: null })).toBeNull();
    expect(fromNotionRow({ ...row, Amount: -5 })).toBeNull();
    expect(fromNotionRow({ ...row, Amount: "20" })).toBeNull();
    expect(fromNotionRow({ ...row, "date:Date:start": null })).toBeNull();
  });

  it("reads page ids from ids and links", () => {
    expect(pageKey("42bec216-d43b-8188-bde7-d90a126c83a5")).toBe("42bec216d43b8188bde7d90a126c83a5");
    expect(pageKey("https://app.notion.com/p/42bec216d43b8188bde7d90a126c83a5?pvs=204")).toBe("42bec216d43b8188bde7d90a126c83a5");
    expect(pageKey("nothing here")).toBeNull();
  });

  it("has a column for every category", () => {
    expect(TABLE_SCHEMA).toContain("'Entertainment':");
    expect(TABLE_SCHEMA).toContain('"Last edited" LAST_EDITED_TIME');
  });
});

describe("keeping paisa and Notion in step", () => {
  const value = { amountPaise: 1000, description: "Tea", category: "Food" as const, spentOn: "2026-12-01" };
  const T1 = "2026-12-01T10:00:00.000Z";
  const T2 = "2026-12-01T11:00:00.000Z";
  const T3 = "2026-12-01T12:00:00.000Z";
  const local = (over: Partial<LocalExpense> = {}): LocalExpense => ({
    ...value,
    id: 1,
    notionPage: "p1",
    notionSeenAt: T1,
    pending: false,
    updatedAt: T1,
    ...over,
  });
  const row = (over: Partial<NotionRow> = {}): NotionRow => ({ page: "p1", lastEdited: T1, value, ...over });
  const none = new Set<string>();

  it("adds new Notion rows, and counts half-filled ones as left out", () => {
    const plan = planSync([row({ page: "new" }), row({ page: "half", value: null })], [], none);
    expect(plan.insert).toEqual([{ value, page: "new", seenAt: T1 }]);
    expect(plan.skipped).toBe(1);
  });

  it("adds paisa expenses that aren't in Notion yet", () => {
    const fresh = local({ notionPage: null, notionSeenAt: null, pending: true });
    expect(planSync([], [fresh], none).pushCreate).toEqual([fresh]);
  });

  it("does nothing when nothing changed", () => {
    const plan = planSync([row()], [local()], none);
    expect([plan.insert, plan.updateLocal, plan.deleteLocal, plan.pushUpdate, plan.markSeen].flat()).toEqual([]);
  });

  it("takes an edit made in Notion", () => {
    const edited = { ...value, amountPaise: 2000 };
    expect(planSync([row({ lastEdited: T2, value: edited })], [local()], none).updateLocal).toEqual([{ id: 1, value: edited, seenAt: T2 }]);
  });

  it("writes an edit made in paisa", () => {
    const mine = local({ pending: true, updatedAt: T2, amountPaise: 3000 });
    expect(planSync([row()], [mine], none).pushUpdate).toEqual([mine]);
  });

  it("lets the later edit win when both sides changed", () => {
    const notionLater = planSync([row({ lastEdited: T3, value: { ...value, amountPaise: 2000 } })], [local({ pending: true, updatedAt: T2, amountPaise: 3000 })], none);
    expect(notionLater.updateLocal).toHaveLength(1);
    expect(notionLater.pushUpdate).toEqual([]);
    const paisaLater = planSync([row({ lastEdited: T2, value: { ...value, amountPaise: 2000 } })], [local({ pending: true, updatedAt: T3, amountPaise: 3000 })], none);
    expect(paisaLater.pushUpdate).toHaveLength(1);
    expect(paisaLater.updateLocal).toEqual([]);
  });

  it("only remembers the time when Notion's row still matches (for example after paisa wrote it)", () => {
    const plan = planSync([row({ lastEdited: T2 })], [local({ notionSeenAt: null, pending: true })], none);
    expect(plan.markSeen).toEqual([{ id: 1, seenAt: T2 }]);
    expect(plan.updateLocal).toEqual([]);
    expect(plan.pushUpdate).toEqual([]);
  });

  it("removes an expense whose Notion row was deleted", () => {
    expect(planSync([], [local()], none).deleteLocal).toEqual([1]);
  });

  it("keeps expenses when most rows vanish at once (the table was probably deleted)", () => {
    const many = [1, 2, 3, 4, 5].map((id) => local({ id, notionPage: `p${id}` }));
    const plan = planSync([], many, none);
    expect(plan.deleteLocal).toEqual([]);
    expect(plan.unlink).toEqual([1, 2, 3, 4, 5]);
  });

  it("ignores rows that paisa is moving to Notion's Trash", () => {
    const plan = planSync([row({ page: "gone" })], [], new Set(["gone"]));
    expect(plan.insert).toEqual([]);
  });
});

import { monthLabel, monthShortLabel } from "../lib/dates";

describe("month names", () => {
  it("writes months out in full, and short only for charts", () => {
    expect(monthLabel("2026-12")).toBe("December 2026");
    expect(monthShortLabel("2026-12")).toBe("Dec");
    expect(monthShortLabel("2027-01", true)).toBe("Jan 2027");
  });
});

describe("short amounts", () => {
  it("uses K, L and Cr the Indian way", () => {
    expect(formatINR(35050, "short")).toBe("₹350.5");
    expect(formatINR(1250000, "short")).toBe("₹12.5K");
    expect(formatINR(12500000, "short")).toBe("₹1.25L");
    expect(formatINR(2_00_00_000_00, "short")).toBe("₹2Cr");
    expect(formatINR(12500000)).toBe("₹1,25,000.00");
  });
});

import { dateLabel } from "../lib/dates";

describe("date labels", () => {
  it("writes dates in words", () => {
    expect(dateLabel("2026-12-03")).toBe("3 December 2026");
    expect(dateLabel("2026-12-03", true)).toBe("Thu, 3 December 2026");
  });
});
