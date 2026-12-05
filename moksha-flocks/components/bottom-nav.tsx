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
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[var(--border)] bg-background/90 backdrop-blur-lg safe-area md:bottom-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:rounded-2xl md:border md:px-3 md:py-1.5 md:shadow-lg">
      <div className="flex items-center justify-around gap-0.5 sm:gap-1 md:gap-2">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.label !== "Home" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.label}
              aria-current={active ? "page" : undefined}
              href={item.href}
              className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 transition-all sm:px-3 md:flex-row md:gap-2 md:px-4 ${
                active
                  ? "bg-saffron/15 text-saffron font-semibold"
                  : "text-foreground opacity-75 hover:opacity-100 hover:bg-saffron/5"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] leading-none md:text-xs">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
