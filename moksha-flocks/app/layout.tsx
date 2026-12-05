import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  icons: { icon: "/logo.svg", apple: "/apple-touch-icon.png" },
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
        <meta name="theme-color" content="#7F1D1D" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Moksha Flocks" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link
          rel="preload"
          as="image"
          href="/images/art/hero-480.avif"
          type="image/avif"
          imageSrcSet="/images/art/hero-480.avif 480w, /images/art/hero-768.avif 768w, /images/art/hero-1200.avif 1200w"
          imageSizes="(max-width: 640px) 100vw, 1024px"
        />
      </head>
      <body className="h-full">
        {children}
      </body>
    </html>
  );
}
