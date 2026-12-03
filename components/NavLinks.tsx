"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Main pages, in the order they appear in the header.
const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/expenses", label: "Expenses" },
  { href: "/budgets", label: "Budgets" },
  { href: "/settings", label: "Settings" },
  { href: "/help", label: "Help" },
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    // Phones: the links fill the full width (wider labels get a little more). From tablets up: natural width, beside the logo.
    <nav className="flex gap-1 rounded-full border border-border bg-card p-1" aria-label="Main">
      {LINKS.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            data-tour={`nav-${label.toLowerCase()}`}
            className={`flex-auto rounded-full px-0.5 py-2.5 whitespace-nowrap text-center text-xs font-medium transition-colors min-[360px]:py-2 min-[360px]:text-[0.8125rem] min-[420px]:px-2 md:flex-none md:px-3 md:py-1.5 md:text-sm lg:px-4 ${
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
