import type { Metadata, Viewport } from "next";
import { Inter, Lora, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const lora = Lora({ subsets: ["latin"], variable: "--font-display" });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], variable: "--font-reading" });

export const metadata: Metadata = {
  title: "GracePath — Walk by Faith. Live by Grace.",
  description:
    "Multilingual Christian spiritual companion and offline-first PWA for Bible reading, prayer, Rosary, Jesus Prayer, and scripture-grounded study.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/logo.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#243B53",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${lora.variable} ${sourceSerif.variable}`}
      suppressHydrationWarning
    >
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
