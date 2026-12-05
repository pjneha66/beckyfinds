"use client";

import { useEffect, useState } from "react";
import { Headphones, Music, Pause, Play, Radio, Repeat, Upload } from "lucide-react";
import { useAudioPlayer, type Track } from "@/components/mini-player";
import { getActiveDrone, startDrone, stopDrone, type DroneKind } from "@/lib/drones";
import { LotusDivider } from "@/components/sacred-art";

type Category = "All" | "Mantras" | "Kirtan" | "Instrumental" | "Drones";
const CATEGORIES: Category[] = ["All", "Mantras", "Kirtan", "Instrumental", "Drones"];

const DRONES: { id: DroneKind; title: string; subtitle: string; badge: string }[] = [
  { id: "tanpura", title: "Tanpura (Scale C)", subtitle: "Continuous Sa–Pa–Sa harmonic drone for singing & Jaap", badge: "0 KB · Offline" },
  { id: "om", title: "Deep Om Drone (136.1 Hz)", subtitle: "Warm low-frequency resonant Om meditation tone", badge: "0 KB · Offline" },
  { id: "ambience", title: "Meditation Ambience", subtitle: "Soft breathing fifth-chord harmonic pad", badge: "0 KB · Offline" },
];

const RECORDINGS: (Track & { category: Exclude<Category, "All" | "Drones">; license: string; source: string })[] = [
  {
    title: "Hari Haraye Namah Krsna",
    artist: "A. C. Bhaktivedanta Swami · Narottama Das",
    category: "Kirtan",
    duration: "OGG · Kirtan",
    license: "CC BY-SA 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/f/f3/Hari_Haraye_Namah_Krsna_%28Nama_Sankirtana%29_by_Narottama_Dasa.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Hari_Haraye_Namah_Krsna_(Nama_Sankirtana)_by_Narottama_Dasa.ogg",
  },
  {
    title: "Hare Kṛṣṇa Kīrtana and Purport",
    artist: "A. C. Bhaktivedanta Swami Prabhupada · 1966",
    category: "Kirtan",
    duration: "OGG · Kirtan",
    license: "CC BY-SA 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/6/6b/Hare_K%E1%B9%9B%E1%B9%A3%E1%B9%87a_K%C4%ABrtana_and_purport.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Hare_K%E1%B9%9B%E1%B9%A3%E1%B9%87a_K%C4%ABrtana_and_purport.ogg",
  },
  {
    title: "Gayatri Mantra (Vedic Chant)",
    artist: "Traditional Vedic Recitation",
    category: "Mantras",
    duration: "OGG · Mantra",
    license: "CC0 1.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/1/11/Gayatri_mantra.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Gayatri_mantra.ogg",
  },
  {
    title: "Gayatri Mantra (Dawn Recitation)",
    artist: "Wikimedia Commons Community",
    category: "Mantras",
    duration: "WAV · Mantra",
    license: "CC0 1.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/e/e4/Gayatri_Mantra_as_it_is_2021_02_13_05_48_%2B.wav",
    source: "https://commons.wikimedia.org/wiki/File:Gayatri_Mantra_as_it_is_2021_02_13_05_48_%2B.wav",
  },
  {
    title: "Bansuri Flute (E Bass)",
    artist: "Classical Bamboo Flute",
    category: "Instrumental",
    duration: "OGG · Bansuri",
    license: "Public Domain",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/8e/Bansuri_sample_E_bass.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Bansuri_sample_E_bass.ogg",
  },
  {
    title: "Carnatic Bamboo Flute",
    artist: "South Indian Classical Flute",
    category: "Instrumental",
    duration: "OGG · Flute",
    license: "CC BY-SA 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/0/0f/Carnatic_flute.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Carnatic_flute.ogg",
  },
  {
    title: "Indian Folk Classical Flute",
    artist: "Traditional Flute",
    category: "Instrumental",
    duration: "WAV · Flute",
    license: "CC BY-SA 4.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/1/1d/Indian_Folk_Classical_Flute_Music_%281%29.wav",
    source: "https://commons.wikimedia.org/wiki/File:Indian_Folk_Classical_Flute_Music_(1).wav",
  },
  {
    title: "Sitar — Raga Yaman",
    artist: "Hindustani Classical Sitar",
    category: "Instrumental",
    duration: "OGG · Sitar",
    license: "CC BY-SA 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/1/14/Sitar_sample_yaman.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Sitar_sample_yaman.ogg",
  },
  {
    title: "Raga Bag Bhim",
    artist: "Ranjit Makkuni",
    category: "Instrumental",
    duration: "OGG · Raga",
    license: "CC BY-SA 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/a/aa/Raga_Bag_Bhim%2C_Ranjit_Makkuni.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Raga_Bag_Bhim,_Ranjit_Makkuni.ogg",
  },
  {
    title: "Raga Kaushi Kanra",
    artist: "Ranjit Makkuni",
    category: "Instrumental",
    duration: "OGG · Raga",
    license: "CC BY-SA 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/8f/Raga_Kaushi_Kanra%2C_Ranjit_Makkuni.ogg",
    source: "https://commons.wikimedia.org/wiki/File:Raga_Kaushi_Kanra,_Ranjit_Makkuni.ogg",
  },
  {
    title: "Raga Sri",
    artist: "Ranjit Makkuni",
    category: "Instrumental",
    duration: "OGG · Raga",
    license: "CC BY-SA 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/85/RagaSri_%2C_Ranjit_Makkuni.ogg",
    source: "https://commons.wikimedia.org/wiki/File:RagaSri_,_Ranjit_Makkuni.ogg",
  },
  {
    title: "Sitar & Tabla Rendition",
    artist: "Freedom Jam Ensemble (2015)",
    category: "Instrumental",
    duration: "OGA · Live",
    license: "CC BY-SA 4.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/85/Sitar_and_tabla_rendition_-_Freedom_Jam%2C_2015.oga",
    source: "https://commons.wikimedia.org/wiki/File:Sitar_and_tabla_rendition_-_Freedom_Jam,_2015.oga",
  },
];

export default function ListenPage() {
  const { track, playing, loop, select, togglePlay, toggleLoop } = useAudioPlayer();
  const [category, setCategory] = useState<Category>("All");
  const [activeDrone, setActiveDrone] = useState<DroneKind | null>(null);

  useEffect(() => {
    setActiveDrone(getActiveDrone());
  }, []);

  function handleDrone(id: DroneKind) {
    if (activeDrone === id) {
      stopDrone();
      setActiveDrone(null);
    } else {
      if (startDrone(id)) setActiveDrone(id);
    }
  }

  const showDrones = category === "All" || category === "Drones";
  const filteredTracks = category === "Drones"
    ? []
    : category === "All"
      ? RECORDINGS
      : RECORDINGS.filter((r) => r.category === category);

  return (
    <section className="mx-auto max-w-3xl space-y-6 px-3.5 py-4 sm:px-6 sm:py-6">
      <header className="space-y-2">
        <span className="pill-badge">
          <Headphones size={14} /> Sacred Audio
        </span>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Devotional music</h1>
        <p className="text-sm text-muted">
          Offline 0-KB sacred drones, CC/Public Domain mantras, kirtan, and classical ragas.
        </p>
      </header>

      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible" role="tablist" aria-label="Audio categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={category === cat}
            onClick={() => setCategory(cat)}
            className={`min-h-12 shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors ${
              category === cat
                ? "border-saffron bg-amber-700 text-white"
                : "border-[var(--border)] text-muted hover:text-foreground"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {showDrones && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Radio size={17} className="text-saffron" />
            <h2 className="text-lg font-bold">Sacred Drones (100% Offline)</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {DRONES.map((drone) => {
              const isPlaying = activeDrone === drone.id;
              return (
                <article
                  key={drone.id}
                  className={`card flex flex-col justify-between gap-3 p-4 ${isPlaying ? "border-saffron/60 bg-saffron/5" : ""}`}
                >
                  <div className="space-y-1">
                    <span className="pill-badge text-[10px]">{drone.badge}</span>
                    <h3 className="text-sm font-bold">{drone.title}</h3>
                    <p className="text-xs text-muted">{drone.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDrone(drone.id)}
                    className={isPlaying ? "btn-primary w-full" : "btn-outline w-full"}
                  >
                    {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                    <span>{isPlaying ? "Stop Drone" : "Play Loop"}</span>
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {filteredTracks.length > 0 && (
        <>
          <LotusDivider label="Wikimedia Commons" />
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Music size={17} className="text-saffron" />
              <h2 className="text-lg font-bold">Mantras, Kirtan &amp; Ragas ({filteredTracks.length})</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredTracks.map((item) => {
                const isCurrent = track?.url === item.url;
                const isPlaying = isCurrent && playing;
                return (
                  <article key={item.url} className={`card flex flex-col justify-between gap-3 p-4 ${isCurrent ? "border-saffron/60" : ""}`}>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="pill-badge text-[10px]">{item.category}</span>
                        <span className="text-[11px] text-muted">{item.duration}</span>
                      </div>
                      <h3 className="text-base font-bold leading-snug">{item.title}</h3>
                      <p className="text-xs text-muted">{item.artist}</p>
                      <p className="text-[11px] text-muted">
                        <a className="underline hover:text-saffron" target="_blank" rel="noreferrer" href={item.source}>
                          Wikimedia Commons
                        </a>{" "}
                        · {item.license}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        className="btn-primary flex-1"
                        onClick={() => (isCurrent ? togglePlay() : select(item))}
                      >
                        {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                        <span>{isPlaying ? "Pause" : isCurrent ? "Resume" : "Play"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={toggleLoop}
                        aria-label={`Loop ${item.title}`}
                        aria-pressed={loop}
                        className={`btn-icon border border-[var(--border)] ${loop ? "bg-saffron/15 text-saffron" : ""}`}
                      >
                        <Repeat size={16} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </>
      )}

      <div className="rounded-2xl border border-gold/40 bg-gradient-to-br from-[#231914] to-[#140F0C] p-5 text-[#FFF8ED] shadow-md space-y-3">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-amber-200">Personal Devotional Library</h2>
          <p className="text-xs text-amber-100/80">
            Import MP3, OGG, WAV, or M4A audio from your device. Files stay private and never leave your browser.
          </p>
        </div>
        <label
          htmlFor="audio-file"
          className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-700/90 px-4 py-3 text-sm font-semibold text-white hover:bg-amber-700 transition-colors sm:w-auto"
        >
          <Upload size={16} />
          <span>Import audio from device</span>
        </label>
        <input
          id="audio-file"
          className="sr-only"
          type="file"
          accept="audio/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) select({ title: file.name, artist: "Device audio", url: URL.createObjectURL(file), local: true });
            event.target.value = "";
          }}
        />
      </div>
    </section>
  );
}
