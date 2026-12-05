/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./app/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./lib/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        saffron: "#D97706",
        maroon: "#7F1D1D",
        gold: "#C9A227",
        ivory: "#FFF8ED",
        sand: "#F1E5D1",
        "primary-text": "#29221C",
        "dark-bg": "#121212",
        "dark-surface": "#1E1E1E",
        background: "var(--background)",
        foreground: "var(--foreground)",
        muted: "var(--muted)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "sans-serif"],
        serifDevanagari: ["var(--font-noto-serif-devanagari)", '"Noto Serif Devanagari"', "serif"],
        sansDevanagari: ["var(--font-noto-sans-devanagari)", '"Noto Sans Devanagari"', "sans-serif"],
      },
      borderRadius: {
        xl: "12px",
        "2xl": "16px",
        "3xl": "24px",
      },
      animation: {
        "pulse-soft": "pulse-soft 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "bead-tap": "bead-tap 0.15s ease-out",
      },
      keyframes: {
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.7" },
        },
        "bead-tap": {
          "0%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.25)" },
          "100%": { transform: "scale(1)" },
        },
      },
    },
  },
  plugins: [],
}
