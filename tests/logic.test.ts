import { afterEach, describe, expect, it, vi } from "vitest";
import { pickCategory } from "../lib/categorize";
import { csvCell, expensesToCsv } from "../lib/csv";
import { addMonths, isValidDate, todayIST } from "../lib/dates";
import { escapeLike, parseFilters } from "../lib/filters";
import { parseRupees, paiseToInput } from "../lib/money";
import { checkPassword, createSessionToken, SESSION_SECONDS, verifySessionToken } from "../lib/session";
import { validateExpense } from "../lib/validation";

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
});

describe("session", () => {
  afterEach(() => vi.unstubAllEnvs());
  const setup = (password = "test-password") => {
    vi.stubEnv("APP_PASSWORD", password);
    vi.stubEnv("SESSION_SECRET", "x".repeat(32));
  };
  it("accepts only valid, unexpired tokens", () => {
    setup();
    const token = createSessionToken(0);
    expect(verifySessionToken(token, 1000)).toBe(true);
    expect(verifySessionToken(token, (SESSION_SECONDS + 1) * 1000)).toBe(false);
    expect(verifySessionToken(`9${token}`, 1000)).toBe(false);
    expect(verifySessionToken(undefined)).toBe(false);
  });
  it("logs out when the password changes", () => {
    setup();
    const token = createSessionToken(0);
    setup("another-password");
    expect(verifySessionToken(token, 1000)).toBe(false);
  });
  it("fails closed without settings", () => {
    vi.stubEnv("APP_PASSWORD", "");
    expect(checkPassword("")).toBe(false);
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
