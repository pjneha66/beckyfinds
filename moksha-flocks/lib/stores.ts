import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { db, type UserPreferences } from "@/lib/db";
import { AppLanguage, DEFAULT_LOCALE } from "@/lib/content";

export interface PreferencesState {
  prefs: UserPreferences | null;
  setInterfaceLanguage: (lang: AppLanguage) => void;
  setScriptureLanguage: (lang: AppLanguage) => void;
  setTranslationLanguage: (lang: AppLanguage) => void;
  setTheme: (theme: UserPreferences["theme"]) => void;
  setFontSize: (size: number) => void;
  setLineSpacing: (spacing: number) => void;
  setMargins: (margins: number) => void;
  setTtsVoice: (voice?: string) => void;
  setTtsRate: (rate: number) => void;
  setJaapHaptic: (v: boolean) => void;
  setJaapBell: (v: boolean) => void;
  setReducedMotion: (v: boolean) => void;
  savePrefs: () => Promise<void>;
}

const DEFAULT_PREFS: UserPreferences = {
  id: "prefs",
  interfaceLanguage: DEFAULT_LOCALE,
  scriptureLanguage: "sa",
  translationLanguage: DEFAULT_LOCALE,
  theme: "dark",
  fontSize: 18,
  lineSpacing: 1.6,
  margins: 24,
  ttsRate: 1,
  jaapHaptic: true,
  jaapBell: false,
  reducedMotion: false,
  updatedAt: Date.now(),
};

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      prefs: DEFAULT_PREFS,
      setInterfaceLanguage: (lang) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, interfaceLanguage: lang, updatedAt: Date.now() } : null })),
      setScriptureLanguage: (lang) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, scriptureLanguage: lang, updatedAt: Date.now() } : null })),
      setTranslationLanguage: (lang) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, translationLanguage: lang, updatedAt: Date.now() } : null })),
      setTheme: (theme) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, theme, updatedAt: Date.now() } : null })),
      setFontSize: (size) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, fontSize: size, updatedAt: Date.now() } : null })),
      setLineSpacing: (spacing) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, lineSpacing: spacing, updatedAt: Date.now() } : null })),
      setMargins: (margins) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, margins, updatedAt: Date.now() } : null })),
      setTtsVoice: (voice) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, ttsVoice: voice, updatedAt: Date.now() } : null })),
      setTtsRate: (rate) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, ttsRate: rate, updatedAt: Date.now() } : null })),
      setJaapHaptic: (v) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, jaapHaptic: v, updatedAt: Date.now() } : null })),
      setJaapBell: (v) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, jaapBell: v, updatedAt: Date.now() } : null })),
      setReducedMotion: (v) =>
        set((s) => ({ prefs: s.prefs ? { ...s.prefs, reducedMotion: v, updatedAt: Date.now() } : null })),
      savePrefs: async () => {
        const s = usePreferencesStore.getState();
        if (!s.prefs) return;
        await db.userPreferences.put(s.prefs);
      },
    }),
    {
      name: "moksha-prefs",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ prefs: s.prefs }),
      skipHydration: true,
      merge: (stored, current) => ({ ...current, prefs: { ...DEFAULT_PREFS, ...(stored as Partial<PreferencesState> | undefined)?.prefs } }),
    }
  )
);
