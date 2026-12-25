export const themeScript = {
  apply: (theme: "light" | "dark" | "sepia") => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.remove("light", "dark", "sepia");
    root.classList.add(theme);
    // meta theme-color
    const meta = document.querySelector('meta[name="theme-color"]');
    const colors = { light: "#FAF4E8", dark: "#0E0D0C", sepia: "#F1E4CD" };
    if (meta) meta.setAttribute("content", colors[theme]);
  },
};
