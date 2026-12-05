import { getTranslations } from "@/lib/translations";
import { LocalLink as Link } from "@/lib/navigation";
import { listScriptures } from "@/lib/content";
import { BookOpen, Clock, Bookmark } from "lucide-react";

export const dynamic = "force-static";

export default async function ReadLibrary() {
  const t = await getTranslations({ namespace: "scriptures", locale: "en" });
  const scriptures = listScriptures();

  return (
    <div className="p-4 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{t("library")}</h1>
        <p className="text-sm text-muted">{t("selectScripture")}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {scriptures.map((s) => (
          <Link
            key={s.id}
            href={`/read/${s.id}`}
            className="card flex flex-col"
          >
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="h-5 w-5 text-saffron" />
              <span className="text-xs uppercase tracking-wider text-muted">{s.structure}</span>
            </div>
            <h3 className="font-semibold text-base">{s.name}</h3>
            {s.nameNative && <p className="mt-1 text-sm serif-hi text-primary-text dark:text-foreground">{s.nameNative}</p>}
            <p className="mt-2 text-xs text-muted flex-1">{s.description}</p>
            <div className="mt-auto flex items-center gap-2 text-xs text-muted">
              <span>{s.attribution}</span>
              <span className="ml-auto">{s.license}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
