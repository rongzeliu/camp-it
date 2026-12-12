export type ThemeMode = "light" | "dark" | "system";
export type AccentTheme = "campfire" | "pine" | "lake" | "berry";

export interface ThemePreferences {
  mode: ThemeMode;
  accent: AccentTheme;
}

const THEME_KEY = "camp_it_theme";

const DEFAULT_PREFS: ThemePreferences = {
  mode: "system",
  accent: "campfire",
};

export function getThemePreferences(): ThemePreferences {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ThemePreferences>;
    return {
      mode: parsed.mode === "light" || parsed.mode === "dark" || parsed.mode === "system"
        ? parsed.mode
        : "system",
      accent:
        parsed.accent === "campfire" ||
        parsed.accent === "pine" ||
        parsed.accent === "lake" ||
        parsed.accent === "berry"
          ? parsed.accent
          : "campfire",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function applyThemePreferences(prefs: ThemePreferences): void {
  const root = document.documentElement;
  if (prefs.mode === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", prefs.mode);
  }
  root.setAttribute("data-accent", prefs.accent);
  localStorage.setItem(THEME_KEY, JSON.stringify(prefs));
}
