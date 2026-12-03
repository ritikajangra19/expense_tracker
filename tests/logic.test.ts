import { afterEach, describe, expect, it, vi } from "vitest";
import { pickCategory } from "../lib/categorize";
import { csvCell, expensesToCsv } from "../lib/csv";
import { addMonths, isValidDate, todayIST } from "../lib/dates";
import { escapeLike, parseFilters } from "../lib/filters";
import { formatINR, parseRupees, paiseToInput } from "../lib/money";
import { hashPassword, verifyPassword } from "../lib/password";
import { createSessionToken, isConfigured, SESSION_SECONDS, verifySessionToken } from "../lib/session";
import { amountProblem, budgetProblem, checkAccountForm, notionLinkProblem, validateExpense } from "../lib/validation";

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
  it("checks the Notion link", () => {
    expect(notionLinkProblem("", false)).toMatch(/paste/);
    expect(notionLinkProblem("hello", false)).toMatch(/Copy link/);
    expect(notionLinkProblem("https://www.notion.so/x", true)).toBeNull();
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

import { buildReport } from "../lib/report";

describe("notion report", () => {
  it("summarises totals, categories and budgets, and escapes descriptions", () => {
    const md = buildReport({
      monthName: "December 2026",
      total: 150000,
      count: 3,
      previousTotal: 100000,
      categories: [
        { category: "Food", totalPaise: 100000, count: 2 },
        { category: "Bills", totalPaise: 50000, count: 1 },
      ],
      budgets: [{ category: "Food", limit: 80000, spent: 100000 }],
      biggest: { description: "# [dinner](x)", amountPaise: 90000, spentOn: "2026-12-02" },
    });
    expect(md).toContain("50% more than last month");
    expect(md).toContain("- Food:");
    expect(md).toContain("67%");
    expect(md).toContain("over by");
    expect(md).toContain("\\# \\[dinner\\](x)");
  });
});

import { chooseColumns, parseNotionLink, readTable, rowToExpense } from "../lib/notion-import-map";
import { reportRow } from "../lib/report";

describe("notion import", () => {
  const fetched = {
    text: '<data-source url="{{collection://42bec216-d43b-813a-a668-000b38efc544}}">\n<data-source-state>\n{"name":"Spends","schema":{"Item":{"name":"Item","type":"title"},"Price":{"name":"Price","type":"number"},"Paid on":{"name":"Paid on","type":"date"},"Category":{"name":"Category","type":"select"},"Notes":{"name":"Notes","type":"text"}}}\n</data-source-state>',
  };

  it("reads the table and picks the right columns", () => {
    const table = readTable(fetched);
    expect(table?.dataSource).toBe("collection://42bec216-d43b-813a-a668-000b38efc544");
    expect(chooseColumns(table!.columns)).toEqual({ description: "Item", amount: "Price", date: "Paid on", category: "Category" });
    expect(chooseColumns([{ name: "Item", type: "title" }])).toBeNull();
  });

  it("turns rows into expenses and refuses incomplete ones", () => {
    const columns = { description: "Item", amount: "Price", date: "Paid on", category: "Category" };
    expect(rowToExpense({ Item: " Chai ", Price: 20.5, "date:Paid on:start": "2026-12-02", Category: "food" }, columns)).toEqual({
      ok: true,
      value: { description: "Chai", amountPaise: 2050, spentOn: "2026-12-02", category: "Food" },
    });
    expect(rowToExpense({ Item: "Gift", Price: 100, "date:Paid on:start": "2026-12-02", Category: "Gifts" }, columns)).toMatchObject({
      value: { category: "Other" },
    });
    expect(rowToExpense({ Item: "No price", "date:Paid on:start": "2026-12-02" }, columns)).toEqual({ ok: false });
    expect(rowToExpense({ Item: "No date", Price: 5 }, columns)).toEqual({ ok: false });
    expect(rowToExpense({ Item: "Negative", Price: -5, "date:Paid on:start": "2026-12-02" }, columns)).toEqual({ ok: false });
  });

  it("accepts only Notion links", () => {
    expect(parseNotionLink("https://www.notion.so/team/Spends-42bec216d43b812b92b7c3acf0f19073")).toContain("notion.so");
    expect(parseNotionLink("42bec216d43b812b92b7c3acf0f19073")).toBe("42bec216d43b812b92b7c3acf0f19073");
    expect(parseNotionLink("https://evil.example.com/notion.so")).toBeNull();
    expect(parseNotionLink("http://www.notion.so/x")).toBeNull();
  });

  it("builds the reports table row", () => {
    const row = reportRow(
      {
        monthName: "December 2026",
        total: 150050,
        count: 3,
        previousTotal: 0,
        categories: [{ category: "Food", totalPaise: 150050, count: 3 }],
        budgets: [{ category: "Food", limit: 100000, spent: 150050 }],
      },
      "2026-12",
    );
    expect(row).toMatchObject({ Month: "December 2026", Total: 1500.5, Expenses: 3, "Top category": "Food", "Over budget": "__YES__", "date:Month start:start": "2026-12-01" });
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
