export interface SacredTrack {
  id: string;
  title: string;
  artist: string;
  category: "Hymns" | "Chants" | "Instrumental" | "Local";
  duration: string;
  license: string;
  url: string;
}

export const SACRED_TRACKS: SacredTrack[] = [
  {
    id: "amazing-grace",
    title: "Amazing Grace (Strolling Strings)",
    artist: "U.S. Air Force Band",
    category: "Hymns",
    duration: "3:18",
    license: "Public Domain",
    url: "https://upload.wikimedia.org/wikipedia/commons/3/34/Amazing_Grace_%282004%29_-_Strolling_Strings_-_United_States_Air_Force_Band.mp3",
  },
  {
    id: "silent-night",
    title: "Silent Night",
    artist: "USAF Singing Sergeants",
    category: "Hymns",
    duration: "3:04",
    license: "Public Domain",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/8e/Silent_Night_-_Singing_Sergeants_-_United_States_Air_Force_Band.mp3",
  },
  {
    id: "ave-maria",
    title: "Ave Maria in Due",
    artist: "USAF Heritage of America Band",
    category: "Hymns",
    duration: "3:42",
    license: "Public Domain",
    url: "https://upload.wikimedia.org/wikipedia/commons/3/3a/Ave_Maria_in_Due_-_Concert_Band_-_United_States_Air_Force_Heritage_of_America_Band.mp3",
  },
  {
    id: "kyrie-eleison",
    title: "Kyrie Eleison (Gregorian)",
    artist: "Aurel von Bismarck",
    category: "Chants",
    duration: "1:45",
    license: "CC BY 4.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/4/40/%28Aurel_von_Bismarck%29_EG_178%2C1_Kyrie_eleison_%28gregorianisch%29.mp3",
  },
  {
    id: "gregorian-chant",
    title: "Gregorian Chant",
    artist: "Kevin MacLeod",
    category: "Chants",
    duration: "3:14",
    license: "CC BY 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/8/8c/Gregorian_Chant_%28ISRC_USUAN1600052%29.mp3",
  },
  {
    id: "jesu-joy",
    title: "Jesu, Joy of Man's Desiring",
    artist: "J.S. Bach (Kevin MacLeod)",
    category: "Instrumental",
    duration: "3:15",
    license: "CC BY 3.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/5/51/Jesu%2C_Joy_of_Man%27s_Desiring_%28ISRC_USUAN1100189%29.mp3",
  },
  {
    id: "bach-organ-sonata",
    title: "Organ Sonata in G Major, BWV 530",
    artist: "J.S. Bach (Erich Piasetzki)",
    category: "Instrumental",
    duration: "4:08",
    license: "CC BY 1.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/b/bc/Johann_Sebastian_Bach_first_movement_Organ_Sonata_in_G_major_BWV_530_Erich_Piasetzki_Silbermann-Organ.mp3",
  },
  {
    id: "canon-in-d",
    title: "Canon in D Major, P. 37",
    artist: "Johann Pachelbel",
    category: "Instrumental",
    duration: "4:12",
    license: "CC BY 4.0",
    url: "https://upload.wikimedia.org/wikipedia/commons/e/e5/Johann_Pachelbel_Canon_P_37_1694.mp3",
  },
];

type Listener = () => void;

export interface PlayerSnapshot {
  track: SacredTrack | null;
  playing: boolean;
  loop: boolean;
  error: string | null;
}

let audioEl: HTMLAudioElement | null = null;
let snapshot: PlayerSnapshot = { track: null, playing: false, loop: false, error: null };
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((fn) => fn());
}

function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.addEventListener("ended", () => {
      if (!audioEl?.loop) {
        snapshot = { ...snapshot, playing: false };
        emit();
      }
    });
    audioEl.addEventListener("error", () => {
      snapshot = { ...snapshot, playing: false, error: "Could not stream audio track." };
      emit();
    });
  }
  return audioEl;
}

export function subscribeAudioPlayer(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getAudioSnapshot(): PlayerSnapshot {
  return snapshot;
}

export function playSacredTrack(track: SacredTrack): void {
  const el = ensureAudio();
  if (!el) return;

  if (snapshot.track?.id === track.id) {
    if (snapshot.playing) {
      el.pause();
      snapshot = { ...snapshot, playing: false };
    } else {
      el.play().catch(() => undefined);
      snapshot = { ...snapshot, playing: true, error: null };
    }
    emit();
    return;
  }

  el.src = track.url;
  el.loop = snapshot.loop;
  el.play().catch(() => undefined);
  snapshot = { ...snapshot, track, playing: true, error: null };
  emit();
}

export function toggleAudioLoop(): void {
  const next = !snapshot.loop;
  if (audioEl) audioEl.loop = next;
  snapshot = { ...snapshot, loop: next };
  emit();
}

export function stopSacredTrack(): void {
  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
  }
  snapshot = { ...snapshot, track: null, playing: false, error: null };
  emit();
}
