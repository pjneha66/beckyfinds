"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOCALES, DEFAULT_LOCALE, type AppLanguage } from "@/lib/content";

export function useLocale() {
  const segment = usePathname().split("/")[1] as AppLanguage;
  return LOCALES.includes(segment) ? segment : DEFAULT_LOCALE;
}

export function useLocalizedPath(href: string) {
  const locale = useLocale();
  return href === "/" ? `/${locale}/` : `/${locale}${href}`;
}

export function LocalLink({ href, ...props }: React.ComponentProps<typeof Link> & { href: string }) {
  return <Link href={useLocalizedPath(href)} {...props} />;
}
