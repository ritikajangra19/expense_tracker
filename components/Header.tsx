import Link from "next/link";
import { logout } from "@/app/actions";
import { NavLinks } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  return (
    <header className="relative z-10 mb-8 flex flex-wrap items-center justify-between gap-3">
      <Link href="/" className="font-display text-2xl font-bold tracking-tight">
        paisa<span className="text-link">.</span>
      </Link>
      <div className="order-last w-full sm:order-none sm:w-auto">
        <NavLinks />
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <form action={logout}>
          <button className="button-ghost">Log out</button>
        </form>
      </div>
    </header>
  );
}
