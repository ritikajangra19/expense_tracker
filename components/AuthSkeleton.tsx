import { Bone, CardSkeleton } from "./Skeleton";

/** Loading screen for the login and sign-up pages, laid out like AuthPage. */
export function AuthSkeleton({ label }: { label: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 px-4 py-12" aria-busy="true">
      <p className="sr-only" role="status">Loading {label}...</p>
      <div className="flex flex-col gap-2">
        <Bone className="h-4 w-40" />
        <Bone className="h-16 w-48" />
      </div>
      <CardSkeleton lines={4} />
    </main>
  );
}
