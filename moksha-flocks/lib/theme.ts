export const themeScript = {
  apply: (theme: "light" | "dark" | "sepia") => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.classList.remove("light", "dark", "sepia");
    root.classList.add(theme);
    // meta theme-color
    const meta = document.querySelector('meta[name="theme-color"]');
    const colors = { light: "#FFF8ED", dark: "#121212", sepia: "#F1E5D1" };
    if (meta) meta.setAttribute("content", colors[theme]);
  },
};
