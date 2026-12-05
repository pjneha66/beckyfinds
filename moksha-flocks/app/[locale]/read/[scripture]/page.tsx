import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ScriptureBrowser } from "@/components/scripture-browser";
import { catalog } from "@/lib/data";
import { SCRIPTURES } from "@/lib/content";

export function generateStaticParams() {
  return Object.keys(catalog).map((scripture) => ({ scripture }));
}

export default async function ScriptureOverview({ params }: { params: Promise<{ scripture: string }> }) {
  const { scripture } = await params;
  const chapters = catalog[scripture];
  if (!chapters) notFound();

  return <Suspense fallback={<div className="mx-auto min-h-[38rem] max-w-3xl p-4" role="status">Opening scripture…</div>}>
    <ScriptureBrowser scripture={SCRIPTURES[scripture]} chapters={chapters} />
  </Suspense>;
}
