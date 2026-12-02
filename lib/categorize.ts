import type { Category } from "./categories";

export const EXAMPLES: Record<Exclude<Category, "Other">, string[]> = {
  Food: ["lunch at a restaurant", "grocery shopping vegetables and milk", "coffee and snacks", "dinner order from Swiggy or Zomato", "chai or tea"],
  Transport: ["Uber or Ola cab ride", "auto rickshaw fare","petrol for the bike", "metro or bus ticket", "train or flight booking"],
  Shopping: ["new clothes and shoes", "Amazon or Flipkart order", "bought a phone or headphones", "furniture and home items"],
  Bills: ["electricity bill", "mobile recharge and internet bill", "house rent", "water and gas bill"],
  Health: ["doctor consultation fee", "medicines from pharmacy", "gym membership", "hospital and lab test"],
  Entertainment: ["movie tickets", "Netflix or Spotify subscription", "video game purchase", "concert or amusement park"],
  Education: ["online course fee", "Udemy or Coursera programming class","textbooks and stationery", "college tuition fee", "exam registration fee"],
};

export const THRESHOLD = 0.35;

/** Cosine similarity of two vectors that are already normalised to length 1. */
export function similarity(a: ArrayLike<number>, b: ArrayLike<number>) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

/** Picks the category of the closest example, or "Other" when nothing is close enough. */
export function pickCategory(
  input: ArrayLike<number>,
  examples: { category: Category; vector: ArrayLike<number> }[],
  threshold = THRESHOLD,
): Category {
  let best: Category = "Other";
  let bestScore = threshold;
  for (const example of examples) {
    const score = similarity(input, example.vector);
    if (score >= bestScore) {
      best = example.category;
      bestScore = score;
    }
  }
  return best;
}
