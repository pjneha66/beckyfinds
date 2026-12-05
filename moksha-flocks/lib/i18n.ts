import { LOCALES, DEFAULT_LOCALE } from "@/lib/content";

export type Locale = (typeof LOCALES)[number];

export const NAMESPACE = "common";

export function getLocaleMessages(locale: Locale) {
  return import(`@/messages/${locale}.json`);
}
