import { ArrowRight, BookOpen, Compass, Search, Sparkles } from "lucide-react";
import { LocalLink } from "@/lib/navigation";
import { listEbooks } from "@/lib/content";
import { bookPath } from "@/lib/reading-path";
import { DailyRashi } from "@/components/daily-rashi";

export default function ExplorePage() {
  const ebooks = listEbooks();

  return (
    <section className="mx-auto max-w-4xl space-y-5 px-3 py-3.5 sm:space-y-6 sm:px-6 sm:py-6">
      <header className="space-y-1.5">
        <span className="pill-badge">
          <Compass size={13} /> Discover
        </span>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Explore</h1>
        <p className="text-xs text-muted sm:text-sm">
          Navigate sacred scriptures, check your Daily Rashi, or open full-chapter public domain ebooks.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
        <LocalLink className="card-interactive flex flex-col justify-between gap-2 p-3.5 sm:p-4" href="/ask">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-saffron/15 text-saffron">
            <Sparkles size={18} />
          </span>
          <div>
            <h2 className="text-sm font-bold sm:text-base">Ask the Gita</h2>
            <p className="mt-0.5 line-clamp-2 text-[11px] text-muted sm:text-xs">Find a verse for what you are facing.</p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-saffron">
            Open <ArrowRight size={13} />
          </span>
        </LocalLink>

        <LocalLink href="/search" className="card-interactive flex flex-col justify-between gap-2 p-3.5 sm:p-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-saffron/15 text-saffron">
            <Search size={18} />
          </span>
          <div>
            <h2 className="text-sm font-bold sm:text-base">Search scriptures</h2>
            <p className="mt-0.5 line-clamp-2 text-[11px] text-muted sm:text-xs">Chapters and passages across editions.</p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-saffron">
            Search <ArrowRight size={13} />
          </span>
        </LocalLink>

        <LocalLink href="/read" className="card-interactive col-span-2 flex items-center justify-between gap-3 p-3.5 sm:col-span-1 sm:flex-col sm:items-start sm:p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-saffron/15 text-saffron">
            <BookOpen size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold sm:text-base">Browse scripture editions</h2>
            <p className="mt-0.5 text-[11px] text-muted sm:text-xs">Gita, Ramayana, Mahabharata &amp; ebooks.</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-saffron">
            Browse <ArrowRight size={13} />
          </span>
        </LocalLink>
      </div>

      <DailyRashi compact />

      <div className="space-y-2.5">
        <h2 className="text-base font-bold sm:text-lg">Public Domain Ebooks</h2>
        <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
          {ebooks.map((book) => (
            <LocalLink key={book.id} href={bookPath(book.id)} className="card-interactive flex min-h-16 items-center justify-between gap-3 p-3.5 sm:p-4">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold sm:text-base">{book.name}</h3>
                <p className="truncate text-[11px] text-muted sm:text-xs">{book.edition}</p>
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
