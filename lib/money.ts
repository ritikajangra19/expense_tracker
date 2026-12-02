export const MAX_PAISE = 1_00_00_000 * 100; // one crore rupees

/** Converts typed rupees ("1,250.50") to whole paise without floating point math. */
export function parseRupees(input: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input.trim().replace(/,/g, ""));
  if (!match) return null;
  const paise = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return paise > 0 && paise <= MAX_PAISE ? paise : null;
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function formatINR(paise: number): string {
  return inr.format(paise / 100);
}

/** Plain value for editing, e.g. 125050 -> "1250.50". */
export function paiseToInput(paise: number): string {
  return (paise / 100).toFixed(2);
}
