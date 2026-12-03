"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto mt-24 max-w-sm px-4">
      <div className="card space-y-3">
        <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
        <p className="text-sm text-muted">We couldn&apos;t load your data just now. Please try again in a moment.</p>
        <button className="button-primary" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
