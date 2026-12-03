import { Header } from "./Header";

/** A grey placeholder block. Pass Tailwind sizes, e.g. "h-6 w-40". */
export function Bone({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

/** A card with a title bar and a few lines, for loading screens. */
export function CardSkeleton({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div className={`card flex flex-col gap-3 ${className}`}>
      <Bone className="h-6 w-36" />
      {Array.from({ length: lines }, (_, i) => (
        <Bone key={i} className={`h-4 ${i % 2 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

/** Page frame shown instantly while a tab's data loads. The real header stays usable. */
export function PageSkeleton({ wide = false, label, children }: { wide?: boolean; label: string; children: React.ReactNode }) {
  return (
    <main className={`mx-auto flex ${wide ? "max-w-5xl" : "max-w-3xl"} flex-col gap-8 px-4 py-8`} aria-busy="true">
      <Header />
      <p className="sr-only" role="status">Loading {label}...</p>
      {children}
    </main>
  );
}
