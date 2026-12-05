import { localDate } from "./local-date";

export interface RashiInfo {
  id: string;
  sanskrit: string;
  english: string;
  symbol: string;
  graha: string;
  element: string;
  elementKey: "fire" | "earth" | "air" | "water";
  mantra: string;
  jaapMantraId: string;
}

export const RASHIS: RashiInfo[] = [
  { id: "mesha", sanskrit: "मेष (Mesha)", english: "Aries", symbol: "♈", graha: "Mangala (Mars)", element: "Agni (Fire)", elementKey: "fire", mantra: "ॐ अं अंगारकाय नमः", jaapMantraId: "om-namah-shivaya" },
  { id: "vrishabha", sanskrit: "वृषभ (Vrishabha)", english: "Taurus", symbol: "♉", graha: "Shukra (Venus)", element: "Prithvi (Earth)", elementKey: "earth", mantra: "ॐ शुं शुक्राय नमः", jaapMantraId: "vasudevaya" },
  { id: "mithuna", sanskrit: "मिथुन (Mithuna)", english: "Gemini", symbol: "♊", graha: "Budha (Mercury)", element: "Vayu (Air)", elementKey: "air", mantra: "ॐ बुं बुधाय नमः", jaapMantraId: "narayanaya" },
  { id: "karka", sanskrit: "कर्क (Karka)", english: "Cancer", symbol: "♋", graha: "Chandra (Moon)", element: "Jala (Water)", elementKey: "water", mantra: "ॐ सों सोमाय नमः", jaapMantraId: "om-namah-shivaya" },
  { id: "simha", sanskrit: "सिंह (Simha)", english: "Leo", symbol: "♌", graha: "Surya (Sun)", element: "Agni (Fire)", elementKey: "fire", mantra: "ॐ घृणि सूर्याय नमः", jaapMantraId: "gayatri" },
  { id: "kanya", sanskrit: "कन्या (Kanya)", english: "Virgo", symbol: "♍", graha: "Budha (Mercury)", element: "Prithvi (Earth)", elementKey: "earth", mantra: "ॐ नमो भगवते वासुदेवाय", jaapMantraId: "vasudevaya" },
  { id: "tula", sanskrit: "तुला (Tula)", english: "Libra", symbol: "♎", graha: "Shukra (Venus)", element: "Vayu (Air)", elementKey: "air", mantra: "ॐ श्रीं महालक्ष्म्यै नमः", jaapMantraId: "radhe-radhe" },
  { id: "vrishchika", sanskrit: "वृश्चिक (Vrishchika)", english: "Scorpio", symbol: "♏", graha: "Mangala (Mars)", element: "Jala (Water)", elementKey: "water", mantra: "ॐ नमः शिवाय", jaapMantraId: "om-namah-shivaya" },
  { id: "dhanu", sanskrit: "धनु (Dhanu)", english: "Sagittarius", symbol: "♐", graha: "Brihaspati (Jupiter)", element: "Agni (Fire)", elementKey: "fire", mantra: "ॐ बृं बृहस्पतये नमः", jaapMantraId: "ram" },
  { id: "makara", sanskrit: "मकर (Makara)", english: "Capricorn", symbol: "♑", graha: "Shani (Saturn)", element: "Prithvi (Earth)", elementKey: "earth", mantra: "ॐ शं शनैश्चराय नमः", jaapMantraId: "ganesh" },
  { id: "kumbha", sanskrit: "कुम्भ (Kumbha)", english: "Aquarius", symbol: "♒", graha: "Shani (Saturn)", element: "Vayu (Air)", elementKey: "air", mantra: "ॐ नमो नारायणाय", jaapMantraId: "narayanaya" },
  { id: "meena", sanskrit: "मीन (Meena)", english: "Pisces", symbol: "♓", graha: "Brihaspati (Jupiter)", element: "Jala (Water)", elementKey: "water", mantra: "ॐ श्री रामाय नमः", jaapMantraId: "ram" },
];

const GUIDANCE = [
  "Lead with steady Dharma today; small, disciplined actions bring lasting clarity.",
  "Pause before reacting. Quiet breath and mindful speech open the right path.",
  "A favorable day for study, contemplation, and completing pending commitments.",
  "Practice gratitude toward elders and mentors; harmony at home strengthens your focus.",
  "Channel your energy into creative service rather than striving for immediate results.",
  "Simplicity brings peace today—clear clutter from your workspace and thoughts.",
  "Seek balance between duty and rest; an honest conversation resolves lingering doubt.",
  "Inner strength deepens through silence. Dedicate ten minutes to Jaap or scripture.",
  "Generosity returns multiplied. Share knowledge or encouragement freely today.",
  "Patience is your greatest ally; steady effort outweighs haste.",
  "Look beyond surface obstacles—cooperative effort brings unexpected progress.",
  "Trust calm intuition and close the day with reflection and peaceful rest.",
];

const COLORS = ["Saffron", "Ivory", "Sandalwood", "Turmeric Gold", "Crimson", "Emerald", "Sky Blue", "Lotus Pink"];

export function getDailyRashi(rashiId: string, date = new Date()) {
  const index = Math.max(0, RASHIS.findIndex((r) => r.id === rashiId));
  const rashi = RASHIS[index];
  const dayKey = localDate(date);
  const seed = dayKey.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) + index * 7;
  return {
    rashi,
    date: dayKey,
    guidance: GUIDANCE[seed % GUIDANCE.length],
    color: COLORS[(seed + index) % COLORS.length],
    luckyNumber: ((seed + 3) % 9) + 1,
  };
}
