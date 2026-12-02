import Link from "next/link";
import { logout } from "@/app/actions";

export function Header() {
  return (
    <header className="mb-6 flex items-center justify-between gap-3">
      <nav className="flex gap-4 font-medium">
        <Link href="/" className="hover:text-accent">
          Dashboard
        </Link>
        <Link href="/expenses" className="hover:text-accent">
          Expenses
        </Link>
      </nav>
      <form action={logout}>
        <button className="cursor-pointer text-sm text-muted hover:text-accent">Log out</button>
      </form>
    </header>
  );
}
