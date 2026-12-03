"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Main pages, in the order they appear in the header.
const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/expenses", label: "Expenses" },
  { href: "/budgets", label: "Budgets" },
  { href: "/settings", label: "Settings" },
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    // Phones: the four links fill the full width (wider labels get a little more). From tablets up: natural width, beside the logo.
    <nav className="flex gap-1 rounded-full border border-border bg-card p-1" aria-label="Main">
      {LINKS.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex-auto rounded-full px-1 py-2 whitespace-nowrap min-[360px]:px-2 text-center text-[0.8125rem] font-medium transition-colors md:flex-none md:px-4 md:py-1.5 md:text-sm ${
              active ? "bg-accent text-accent-ink" : "text-muted hover:text-foreground"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
