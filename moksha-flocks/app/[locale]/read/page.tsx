import { getTranslations } from "@/lib/translations";
import { LocalLink as Link } from "@/lib/navigation";
import { listEbooks, listSacredScriptures } from "@/lib/content";
import { bookPath } from "@/lib/reading-path";
import { BookOpen, Library, ScrollText, ArrowRight } from "lucide-react";
import { LotusDivider } from "@/components/sacred-art";
import { LibraryContinueBar } from "@/components/library-progress";

const BOOK_ACCENTS: Record<string, string> = {
  "bhagavad-gita": "border-l-4 border-l-amber-600",
  ramayana: "border-l-4 border-l-rose-700",
  mahabharata: "border-l-4 border-l-orange-700",
  "song-celestial": "border-l-4 border-l-amber-500",
  dhammapada: "border-l-4 border-l-yellow-600",
  "yoga-sutras": "border-l-4 border-l-emerald-700",
  upanishads: "border-l-4 border-l-indigo-600",
  "ramayana-english": "border-l-4 border-l-red-700",
  "mahabharata-english": "border-l-4 border-l-amber-800",
};

export const dynamic = "force-static";

export default async function ReadLibrary() {
  const t = await getTranslations({ namespace: "scriptures", locale: "en" });
  const scriptures = listSacredScriptures();
  const ebooks = listEbooks();

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-3.5 py-4 sm:px-6 sm:py-6">
      <header className="space-y-2">
        <span className="pill-badge">
          <Library size={14} /> Digital Library
        </span>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("library")}</h1>
        <p className="text-sm text-muted">{t("selectScripture")}</p>
      </header>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ScrollText className="h-5 w-5 text-saffron" />
          <h2 className="text-lg font-bold sm:text-xl">Sacred Sanskrit Scriptures</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {scriptures.map((s, idx) => (
            <div
              key={s.id}
              style={{ animationDelay: `${idx * 60}ms` }}
              className={`card-interactive animate-page-enter min-w-0 flex flex-col gap-3 p-4 active:scale-[0.99] ${BOOK_ACCENTS[s.id] ?? ""}`}
            >
              <Link href={`/read/${s.id}`} className="flex flex-1 flex-col gap-3">
                <div className="flex items-start gap-3">
                  {s.coverImage && (
                    <img
                      src={s.coverImage}
                      alt={s.name}
                      width={64}
                      height={96}
                      loading="lazy"
                      className="h-24 w-16 shrink-0 rounded-lg border border-[var(--border)] object-cover shadow-sm"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="pill-badge text-[10px]">{s.language ?? "Sanskrit"}</span>
                    <h3 className="text-base font-bold leading-snug">{s.name}</h3>
                    {s.nameNative && (
                      <p lang="sa" className="serif-hi text-sm text-saffron">
                        {s.nameNative}
                      </p>
                    )}
                  </div>
                </div>
                <p className="flex-1 text-xs leading-relaxed text-muted">{s.description}</p>
                <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs text-muted">
                  <span className="truncate">{s.coverCredit ?? s.edition}</span>
                  <span className="shrink-0 font-semibold text-saffron">Open →</span>
                </div>
              </Link>
              <LibraryContinueBar scriptureId={s.id} />
            </div>
          ))}
        </div>
      </section>

      <LotusDivider label="Public Domain Ebooks" />

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-saffron" />
          <div>
            <h2 className="text-lg font-bold sm:text-xl">Public Domain &amp; Internet Archive Ebooks</h2>
            <p className="text-xs text-muted">
              Full-chapter English editions from Project Gutenberg &amp; Internet Archive, cached for offline reading.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ebooks.map((book, idx) => (
            <div
              key={book.id}
              style={{ animationDelay: `${idx * 60}ms` }}
              className={`card animate-page-enter min-w-0 flex flex-col justify-between gap-4 p-4 active:scale-[0.99] transition-transform ${BOOK_ACCENTS[book.id] ?? ""}`}
            >
              <div className="flex items-start gap-3.5">
                {book.coverImage && (
                  <img
                    src={book.coverImage}
                    alt={book.name}
                    width={76}
                    height={114}
                    loading="lazy"
                    className="h-28 w-20 shrink-0 rounded-xl border border-[var(--border)] object-cover shadow-md"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <span className="pill-badge text-[10px]">{book.edition}</span>
                  <h3 className="text-base font-bold leading-snug sm:text-lg">{book.name}</h3>
                  {book.nameNative && (
                    <p lang="sa" className="serif-hi text-xs text-muted">
                      {book.nameNative}
                    </p>
                  )}
                  <p className="text-xs leading-relaxed text-muted line-clamp-3">{book.description}</p>
                  <p className="text-[11px] text-muted">{book.coverCredit ?? book.attribution}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                <Link href={bookPath(book.id)} className="btn-primary flex-1 text-center">
                  Read Full Book <ArrowRight size={15} />
                </Link>
                <Link href={`/read/${book.id}`} className="btn-outline">
                  Chapters
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
