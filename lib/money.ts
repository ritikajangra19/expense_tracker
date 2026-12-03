export const MAX_PAISE = 1_00_00_000 * 100; // one crore rupees

/** Converts typed rupees ("1,250.50") to whole paise without floating point math. */
export function parseRupees(input: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim().replace(/,/g, ""));
  if (!match) return null;
  const paise = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return paise > 0 && paise <= MAX_PAISE ? paise : null;
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const upTo = (digits: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits });

/** How amounts are shown, chosen in Settings: "full" is ₹1,25,000.00, "short" is ₹1.25L. */
export type AmountStyle = "full" | "short";
export const AMOUNT_STYLES: AmountStyle[] = ["full", "short"];

export function formatINR(paise: number, style: AmountStyle = "full"): string {
  if (style === "full") return inr.format(paise / 100);
  const rupees = paise / 100;
  const size = Math.abs(rupees);
  const sign = rupees < 0 ? "-" : "";
  if (size >= 1_00_00_000) return `${sign}₹${upTo(2).format(size / 1_00_00_000)}Cr`;
  if (size >= 1_00_000) return `${sign}₹${upTo(2).format(size / 1_00_000)}L`;
  if (size >= 1_000) return `${sign}₹${upTo(1).format(size / 1_000)}K`;
  return `${sign}₹${upTo(2).format(size)}`;
}

/** Plain value for editing, e.g. 125050 -> "1250.50". */
export function paiseToInput(paise: number): string {
  return (paise / 100).toFixed(2);
}
