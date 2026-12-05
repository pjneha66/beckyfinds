import { readFileSync } from "fs";
import path from "path";

export type TranslationNamespace =
  | "common"
  | "home"
  | "scriptures"
  | "reader"
  | "search"
  | "listen"
  | "settings"
  | "panchang"
  | "festival"
  | "jaap";

export interface Translations {
  (key: string): string;
}

let cache: Record<string, Record<string, any>> = {};

function loadMessages(locale: string): Record<string, any> {
  if (cache[locale]) return cache[locale];
  try {
    const file = path.join(process.cwd(), `messages/${locale}.json`);
    cache[locale] = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    cache[locale] = JSON.parse(readFileSync(path.join(process.cwd(), `messages/en.json`), "utf8"));
  }
  return cache[locale];
}

export function getTranslations(opts: { namespace: TranslationNamespace; locale: string }): Translations {
  const messages = loadMessages(opts.locale);
  const ns = messages[opts.namespace] ?? messages;
  return (key: string) => {
    let val: any = ns;
    for (const part of key.split(".")) {
      val = val?.[part];
    }
    return typeof val === "string" ? val : key;
  };
}
