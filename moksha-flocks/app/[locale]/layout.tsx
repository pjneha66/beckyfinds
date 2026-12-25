import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import { Navbar } from "@/components/navbar";
import { BottomNav } from "@/components/bottom-nav";
import { MiniPlayer } from "@/components/mini-player";
import { LOCALES } from "@/lib/content";

export const metadata: Metadata = {
  title: "Moksha Flocks",
  description: "Ancient Wisdom. Eternal Peace.",
};

export default function LocaleLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <div className="min-h-[100dvh] flex flex-col bg-background text-primary-text dark:text-foreground">
        <Navbar />
        <main className="animate-page-enter flex-1 w-full pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-28">{children}</main>
        <MiniPlayer />
        <BottomNav />
      </div>
    </Providers>
  );
}

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}
