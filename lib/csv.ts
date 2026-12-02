import { paiseToInput } from "./money";

type Row = { spentOn: string; description: string; category: string; amountPaise: number };

/** Quotes a cell, and stops spreadsheet programs from running text that starts like a formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function expensesToCsv(rows: Row[]): string {
  const lines = [["Date", "Description", "Category", "Amount (INR)"].join(",")];
  for (const r of rows) {
    lines.push([r.spentOn, csvCell(r.description), r.category, paiseToInput(r.amountPaise)].join(","));
  }
  // The leading mark helps Excel read the file as UTF-8.
  return `﻿${lines.join("\r\n")}\r\n`;
}
