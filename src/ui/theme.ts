import { useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "day" | "evening";

const CHANGED = "shelfwright-theme-changed";

function readTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "day" || chosen === "evening") return chosen;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "evening" : "day";
}

function subscribe(onChange: () => void): () => void {
  const system = matchMedia("(prefers-color-scheme: dark)");
  system.addEventListener("change", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    system.removeEventListener("change", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => "day");
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be blocked. The choice then lasts until the page closes.
  }
  window.dispatchEvent(new Event(CHANGED));
}
