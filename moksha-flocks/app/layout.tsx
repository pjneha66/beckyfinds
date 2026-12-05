import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  icons: { icon: "/logo.svg", apple: "/icon-192.png" },
  title: {
    template: "%s | Moksha Flocks",
    default: "Moksha Flocks — Ancient Wisdom. Eternal Peace.",
  },
  description: "A digital spiritual companion by Team Flocks. Read sacred scriptures, perform Jaap, listen to devotional music, and explore Vedic knowledge.",
  keywords: ["Moksha Flocks", "Bhagavad Gita", "Ramayana", "Jaap", "spiritual", "Hindu", "meditation"],
  authors: [{ name: "Team Flocks" }],
  openGraph: {
    siteName: "Moksha Flocks",
    title: "Moksha Flocks — Ancient Wisdom. Eternal Peace.",
    description: "A digital spiritual companion by Team Flocks.",
    type: "website",
    locale: "en_IN",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full dark">
      <head>
        <meta name="theme-color" content="#D97706" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Moksha Flocks" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </head>
      <body className="h-full">
        {children}
      </body>
    </html>
  );
}
