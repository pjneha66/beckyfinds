import { notFound } from "next/navigation";
import { LocalLink } from "@/lib/navigation";
import { readingPath } from "@/lib/reading-path";

export function generateStaticParams() {
  return [{ scripture: "bhagavad-gita", chapter: "2", verse: "47" }];
}

export default async function LegacyVerse({ params }: { params: Promise<{ scripture: string; chapter: string; verse: string }> }) {
  const { scripture, chapter, verse } = await params;
  if (scripture !== "bhagavad-gita" || chapter !== "2" || verse !== "47") notFound();
  return <main className="p-4"><LocalLink className="btn-primary" href={readingPath(scripture, chapter, verse)}>Read Bhagavad Gita 2.47</LocalLink></main>;
}
