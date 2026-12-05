import { LocalLink } from "@/lib/navigation";

export default function ExplorePage() {
  return <section className="mx-auto max-w-3xl space-y-4 p-4">
    <h1 className="text-2xl font-bold">Explore</h1>
    <LocalLink className="card block" href="/ask">Ask the Gita</LocalLink>
    <LocalLink href="/search" className="card block">Search the scripture collection</LocalLink>
    <LocalLink href="/read" className="card block">Browse scripture editions</LocalLink>
    <p className="text-muted">Panchang, Nakshatras and festival dates are in a later phase.</p>
  </section>;
}
