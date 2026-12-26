/**
 * Switches the theme with a short cross-fade (View Transitions API: the old
 * and new page are faded with opacity only). Falls back to an instant switch
 * without the API or with prefers-reduced-motion.
 *
 * The class is applied here synchronously so the browser captures the new
 * state; next-themes then stores the choice and keeps the same class.
 */
export function changeThemeSmoothly(theme: string, setTheme: (theme: string) => void): void {
  const doc = document as Document & { startViewTransition?: (update: () => void) => unknown };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!doc.startViewTransition || reduced) {
    setTheme(theme);
    return;
  }

  const dark =
    theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  doc.startViewTransition(() => {
    const root = document.documentElement;

    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
    root.style.colorScheme = dark ? "dark" : "light";
    setTheme(theme);
  });
}
