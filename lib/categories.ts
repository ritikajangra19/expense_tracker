export const CATEGORIES = [
  "Food",
  "Transport",
  "Shopping",
  "Bills",
  "Health",
  "Entertainment",
  "Education",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

/** CSS colour for a category; the values per theme live in globals.css. */
export function categoryColor(category: Category): string {
  return `var(--cat-${category.toLowerCase()})`;
}
