import { ThemeToggle } from "./ThemeToggle";

/** The shared look of the login and sign-up pages. */
export function AuthPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 px-4 py-12">
        <div className="flex flex-col gap-2">
          <p className="eyebrow">Personal expense tracker</p>
          <h1 className="font-display text-6xl font-extrabold tracking-tight sm:text-7xl">
            paisa<span className="text-link">.</span>
          </h1>
        </div>
        <div className="card flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-xl font-bold">{title}</h2>
            <p className="text-sm text-muted">{intro}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
