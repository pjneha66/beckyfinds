import { ArrowRight, BookOpen, Compass, Search, Sparkles } from "lucide-react";
import { LocalLink } from "@/lib/navigation";
import { listEbooks } from "@/lib/content";
import { bookPath } from "@/lib/reading-path";
import { DailyRashi } from "@/components/daily-rashi";

export default function ExplorePage() {
  const ebooks = listEbooks();

  return (
    <section className="mx-auto max-w-4xl space-y-6 p-4 sm:py-6">
      <header className="space-y-2">
        <span className="pill-badge">
          <Compass size={14} /> Discover
        </span>
        <h1 className="text-3xl font-bold tracking-tight">Explore</h1>
        <p className="text-sm text-muted">
          Navigate sacred scriptures, check your Daily Rashi, or open full-chapter public domain ebooks.
        </p>
      </header>

      <DailyRashi compact />

      <div className="grid gap-4 sm:grid-cols-3">
        <LocalLink className="card-interactive flex flex-col justify-between gap-3" href="/ask">
          <Sparkles className="h-5 w-5 text-saffron" />
          <div>
            <h2 className="font-bold">Ask the Gita</h2>
            <p className="mt-1 text-xs text-muted">Find a verse &amp; reflection for what you are facing.</p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-saffron">
            Open <ArrowRight size={13} />
          </span>
        </LocalLink>

        <LocalLink href="/search" className="card-interactive flex flex-col justify-between gap-3">
          <Search className="h-5 w-5 text-saffron" />
          <div>
            <h2 className="font-bold">Search the scripture collection</h2>
            <p className="mt-1 text-xs text-muted">Search chapters and passages across editions.</p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-saffron">
            Search <ArrowRight size={13} />
          </span>
        </LocalLink>

        <LocalLink href="/read" className="card-interactive flex flex-col justify-between gap-3">
          <BookOpen className="h-5 w-5 text-saffron" />
          <div>
            <h2 className="font-bold">Browse scripture editions</h2>
            <p className="mt-1 text-xs text-muted">Gita, Ramayana, Mahabharata &amp; ebooks.</p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-saffron">
            Browse <ArrowRight size={13} />
          </span>
        </LocalLink>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold">Public Domain Ebooks (Full Chapters)</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {ebooks.map((book) => (
            <LocalLink key={book.id} href={bookPath(book.id)} className="card-interactive flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">{book.name}</h3>
                <p className="text-xs text-muted">{book.edition}</p>
              </div>
              <ArrowRight size={16} className="shrink-0 text-saffron" />
            </LocalLink>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted">Panchang, Nakshatras and festival dates are in a later phase.</p>
    </section>
  );
}
