import "server-only";
import { cookies } from "next/headers";
import { AMOUNT_STYLES, type AmountStyle } from "./money";

// Display choices from the Settings page. They live in a cookie so the server draws
// pages the right way the first time. (The theme lives in the browser, see app/layout.tsx.)
export const AMOUNT_COOKIE = "amounts";

export async function getAmountStyle(): Promise<AmountStyle> {
  const value = (await cookies()).get(AMOUNT_COOKIE)?.value;
  return AMOUNT_STYLES.includes(value as AmountStyle) ? (value as AmountStyle) : "full";
}
