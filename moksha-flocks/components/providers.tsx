"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { usePreferencesStore } from "@/lib/stores";
import { themeScript } from "@/lib/theme";

export function Providers({ children }: { children: React.ReactNode }) {
  const theme = usePreferencesStore((state) => state.prefs?.theme);
  const pathname = usePathname();
  useEffect(() => {
    document.documentElement.lang = pathname.split("/")[1] || "en";
    themeScript.apply(theme ?? "dark");
  }, [theme, pathname]);

  useEffect(() => {
    void usePreferencesStore.persist.rehydrate();
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(console.warn);
    }
  }, []);

  return children;
}
