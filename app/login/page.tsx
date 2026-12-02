import { LoginForm } from "@/components/LoginForm";
import { ParallaxShapes } from "@/components/ParallaxShapes";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function LoginPage() {
  return (
    <div className="relative min-h-screen">
      <ParallaxShapes />
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
        <p className="eyebrow rise">Personal expense tracker</p>
        <h1 className="rise font-display text-7xl font-extrabold tracking-tight" style={{ "--d": "80ms" } as React.CSSProperties}>
          paisa<span className="text-link">.</span>
        </h1>
        <div className="card rise mt-8" style={{ "--d": "180ms" } as React.CSSProperties}>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
