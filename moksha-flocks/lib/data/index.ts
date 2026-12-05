import entries from "./catalog.json";

export type ChapterEntry = {
  id: string;
  name: string;
  group: string;
  sourceUrl: string;
  count: number;
  first: number;
};

export const catalog: Record<string, ChapterEntry[]> = entries;
