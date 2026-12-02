// Runs the Hugging Face model in the browser, off the main thread.
import { pipeline } from "@huggingface/transformers";
import type { Category } from "./categories";
import { EXAMPLES, pickCategory } from "./categorize";

export type CategorizeRequest = { id: number; text: string };
export type CategorizeResponse = { id: number; category: Category } | { id: number; error: true };

async function load() {
  const extract = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", { dtype: "q8" });
  const embed = async (texts: string[]) =>
    (await extract(texts, { pooling: "mean", normalize: true })).tolist() as number[][];

  const pairs = Object.entries(EXAMPLES).flatMap(([category, texts]) =>
    texts.map((text) => ({ category: category as Category, text })),
  );
  const vectors = await embed(pairs.map((p) => p.text));
  return { embed, examples: pairs.map((p, i) => ({ category: p.category, vector: vectors[i] })) };
}

let model: ReturnType<typeof load> | undefined;

self.onmessage = async (event: MessageEvent<CategorizeRequest>) => {
  const { id, text } = event.data;
  try {
    model ??= load();
    const { embed, examples } = await model;
    const [vector] = await embed([text]);
    self.postMessage({ id, category: pickCategory(vector, examples) } satisfies CategorizeResponse);
  } catch (error) {
    console.error(error);
    model = undefined;
    self.postMessage({ id, error: true } satisfies CategorizeResponse);
  }
};
