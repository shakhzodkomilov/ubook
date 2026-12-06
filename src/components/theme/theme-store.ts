import {
  THEME_STORAGE_KEY,
  isThemeChoice,
  type Theme,
  type ThemeChoice,
} from "@/lib/theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const listeners = new Set<() => void>();

export function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(saved) ? saved : "system";
  } catch {
    return "system";
  }
}

export function resolveTheme(choice: ThemeChoice): Theme {
  if (choice !== "system") return choice;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

function paint(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

/**
 * Switches the page to `theme`. Turning light plays a sunrise: the light
 * page grows as a sun from the middle of the bottom edge. Turning dark plays
 * it backwards. The motion itself is CSS keyed on `data-transition` (see the
 * theme-sunrise rules in globals.css). Skipped when the browser has no view
 * transitions or the user prefers reduced motion.
 */
function transitionTo(theme: Theme) {
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;

  const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
  if (!document.startViewTransition || reduced) {
    paint(theme);
    return;
  }

  // The sun grows from the middle of the bottom edge; this radius reaches
  // the far top corners, so the circle ends exactly as it covers the screen.
  root.style.setProperty(
    "--sun-radius",
    `${Math.ceil(Math.hypot(window.innerWidth / 2, window.innerHeight))}px`,
  );
  root.dataset.transition = theme === "light" ? "sunrise" : "sunset";
  const transition = document.startViewTransition(() => paint(theme));
  transition.finished.finally(() => delete root.dataset.transition);
}

export function setChoice(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  transitionTo(resolveTheme(choice));
  for (const listener of listeners) listener();
}

/** Subscribes to choice changes, and to the system theme while on "system". */
export function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia(DARK_QUERY);
  const onSystemChange = () => {
    if (readChoice() === "system") transitionTo(resolveTheme("system"));
    listener();
  };
  media.addEventListener("change", onSystemChange);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onSystemChange);
  };
}
