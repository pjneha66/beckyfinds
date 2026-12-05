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
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/50 dark:border-white/10 bg-background/90 dark:bg-dark-bg/90 backdrop-blur-md p-2 safe-area">
      <div className="flex items-center justify-around gap-1">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.label !== "Home" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.label}
              aria-current={active ? "page" : undefined}
              href={item.href}
              className="flex flex-col items-center justify-center gap-1 px-2 py-2 rounded-2xl transition-all"
            >
              <Icon className={`h-5 w-5 ${active ? "text-saffron" : "text-foreground"}`} />
              <span className={`text-[10px] font-medium leading-none ${active ? "text-saffron font-bold" : "text-foreground"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
