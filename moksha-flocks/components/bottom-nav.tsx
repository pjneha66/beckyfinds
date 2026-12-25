"use client";

import { LocalLink as Link } from "@/lib/navigation";
import { Home, BookOpen, Repeat, Music, Compass } from "lucide-react";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", icon: Home, label: "Home" },
  { href: "/read", icon: BookOpen, label: "Read" },
  { href: "/jaap", icon: Repeat, label: "Jaap" },
  { href: "/listen", icon: Music, label: "Listen" },
  { href: "/explore", icon: Compass, label: "Explore" },
];

export function BottomNav() {
  const pathname = usePathname().replace(/^\/[^/]+/, "").replace(/\/$/, "") || "/";

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[var(--border)] bg-background/95 pt-1.5 backdrop-blur-lg safe-bottom md:bottom-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:rounded-2xl md:border md:p-1.5 md:shadow-xl">
      <div className="grid grid-cols-5 gap-1 md:flex md:items-center md:gap-1.5">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.label !== "Home" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.label}
              aria-current={active ? "page" : undefined}
              href={item.href}
              className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-all active:scale-95 md:flex-row md:gap-2 md:px-4 ${
                active
                  ? "bg-saffron/15 font-semibold text-saffron ring-1 ring-saffron/25"
                  : "text-foreground/75 hover:bg-saffron/5 hover:text-foreground"
              }`}
            >
              <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={active ? 2.25 : 1.8} />
              <span className="text-[11px] leading-tight md:text-xs">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
