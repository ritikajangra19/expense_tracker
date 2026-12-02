import { isCategory, type Category } from "./categories";
import { isValidMonth } from "./dates";

export type Filters = { month?: string; category?: Category; q?: string };

type Params = Record<string, string | string[] | undefined>;

/** Reads month, category and search text from page or URL parameters, ignoring bad values. */
export function parseFilters(params: Params): Filters {
  const one = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : undefined;
  };
  const month = one("month");
  const category = one("category");
  const q = one("q")?.trim().slice(0, 100);
  return {
    month: month && isValidMonth(month) ? month : undefined,
    category: category && isCategory(category) ? category : undefined,
    q: q || undefined,
  };
}

/** Makes text safe to use inside an ILIKE pattern, so % and _ are matched literally. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}
