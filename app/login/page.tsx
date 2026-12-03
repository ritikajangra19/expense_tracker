import { ToastOnLoad } from "@/components/Feedback";
import { LoginForm } from "@/components/LoginForm";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { out } = await searchParams;
  return (
    <div className="relative min-h-screen">
      {out === "1" && <ToastOnLoad text="You're logged out." />}
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-4 py-12">
        <div className="flex flex-col gap-2">
          <p className="eyebrow">Personal expense tracker</p>
          <h1 className="font-display text-7xl font-extrabold tracking-tight">
            paisa<span className="text-link">.</span>
          </h1>
        </div>
        <div className="card">
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
