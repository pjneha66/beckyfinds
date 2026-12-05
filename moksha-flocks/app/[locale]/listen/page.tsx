"use client";

import { useAudioPlayer } from "@/components/mini-player";

const recordings = [
  {
    title: "Hari Haraye Namah Krsna",
    artist: "A. C. Bhaktivedanta Swami · text by Narottama Das",
    url: "https://upload.wikimedia.org/wikipedia/commons/f/f3/Hari_Haraye_Namah_Krsna_%28Nama_Sankirtana%29_by_Narottama_Dasa.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Hari_Haraye_Namah_Krsna_(Nama_Sankirtana)_by_Narottama_Dasa.ogg",
  },
  {
    title: "Hare Kṛṣṇa Kīrtana and Purport",
    artist: "A. C. Bhaktivedanta Swami Prabhupada · 1966",
    url: "https://upload.wikimedia.org/wikipedia/commons/6/6b/Hare_K%E1%B9%9B%E1%B9%A3%E1%B9%87a_K%C4%ABrtana_and_purport.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Hare_Kṛṣṇa_Kīrtana_and_purport.ogg",
  },
];

export default function ListenPage() {
  const select = useAudioPlayer((state) => state.select);
  return <section className="mx-auto max-w-xl space-y-4 p-4">
    <h1 className="text-2xl font-bold">Devotional music</h1>
    {recordings.map((track) => <article key={track.url} className="card space-y-2">
      <h2 className="font-semibold">{track.title}</h2>
      <p>{track.artist}</p>
      <p className="text-sm"><a className="underline" href={track.source}>Wikimedia Commons recording</a> ·{" "}
        <a className="underline" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a> · Unmodified</p>
      <button className="btn-primary" onClick={() => select(track)}>Open in player</button>
    </article>)}
    <div className="card space-y-3">
      <label className="block font-medium" htmlFor="audio-file">Open an audio file from this device</label>
      <input id="audio-file" className="max-w-full min-h-11" type="file" accept="audio/*" onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) select({ title: file.name, artist: "Device audio", url: URL.createObjectURL(file), local: true });
        event.target.value = "";
      }} />
      <p className="text-sm text-muted">Imported audio stays on your device.</p>
    </div>
  </section>;
}
