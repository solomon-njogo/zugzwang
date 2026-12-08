"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Crown, Grid2X2, Swords } from "lucide-react";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Insights",
    match: (p: string) => p === "/" || p.startsWith("/patterns"),
    icon: BarChart3,
  },
  {
    href: "/games",
    label: "Games",
    match: (p: string) => p.startsWith("/games"),
    icon: Grid2X2,
  },
  {
    href: "/workbench",
    label: "Workbench",
    match: (p: string) => p.startsWith("/workbench"),
    icon: Swords,
  },
];

export function AppNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-black/35 bg-[#211f1c]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1220px] items-center justify-between gap-3 px-3 py-2.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-[#81b64c]"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#81b64c] text-white shadow-[0_2px_0_0_#537133]">
            <Crown className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-white sm:text-base">
              ZugZwang
            </div>
            <div className="hidden text-[10px] font-semibold uppercase tracking-wider text-[#e7c07a] sm:block">
              Chess Diagnostics
            </div>
          </div>
        </Link>

        <nav
          aria-label="Primary"
          className="flex items-center gap-1 sm:gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
                  active
                    ? "bg-[#383633] text-white ring-1 ring-white/15"
                    : "text-[#c4c1bc] hover:bg-[#2d2b28] hover:text-white"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#81b64c]" : "text-[#9e9c99]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
