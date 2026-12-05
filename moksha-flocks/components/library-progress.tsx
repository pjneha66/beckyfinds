"use client";

import { useEffect, useState } from "react";
import { LocalLink } from "@/lib/navigation";
import { db, type ReadingProgress } from "@/lib/db";
import { readingPath } from "@/lib/reading-path";

export function LibraryContinueBar({ scriptureId }: { scriptureId: string }) {
  const [progress, setProgress] = useState<ReadingProgress>();

  useEffect(() => {
    void db.readingProgress
      .where("scriptureId")
      .equals(scriptureId)
      .first()
      .then((row) => setProgress(row))
      .catch(() => {});
  }, [scriptureId]);

  if (!progress) return null;

  return (
    <div className="space-y-1.5 rounded-xl border border-saffron/30 bg-saffron/10 px-3 py-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-saffron">In Progress · Ch {progress.chapterNumber}</span>
        <LocalLink
          href={readingPath(progress.scriptureId, progress.chapterNumber, progress.verseNumber)}
          className="font-semibold text-foreground underline"
        >
          Continue →
        </LocalLink>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-sand dark:bg-white/10">
        <div className="h-full w-1/3 rounded-full bg-saffron transition-all duration-300" />
      </div>
    </div>
  );
}
