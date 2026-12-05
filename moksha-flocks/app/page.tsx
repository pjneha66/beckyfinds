import Link from "next/link";

export default function Index() {
  return <main className="p-8 max-w-xl mx-auto space-y-4">
    <h1 className="text-3xl font-bold">Moksha Flocks</h1>
    <p>Ancient Wisdom. Eternal Peace.</p>
    <nav aria-label="Choose your language" className="flex flex-wrap gap-4">
      <Link className="btn-primary" href="/en/">English</Link>
      <Link className="btn-outline" href="/hi/">हिन्दी</Link>
      <Link className="btn-outline" href="/sa/">संस्कृतम्</Link>
      <Link className="btn-outline" href="/mr/">मराठी</Link>
    </nav>
  </main>;
}
