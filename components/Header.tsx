import Link from "next/link";
import { LogoutButton } from "./LogoutButton";
import { NavLinks } from "./NavLinks";
import { NotionAutoSync } from "./NotionAutoSync";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/" className="font-display text-2xl font-bold tracking-tight">
        paisa<span className="text-link">.</span>
      </Link>
      <div className="order-last w-full md:order-none md:w-auto">
        <NavLinks />
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <LogoutButton />
      </div>
      <NotionAutoSync />
    </header>
  );
}
