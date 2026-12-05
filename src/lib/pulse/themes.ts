// FILE NAME: src/lib/pulse/themes.ts

export const PULSE_THEMES = [
  { id: "obsidian", name: "Obsidian", group: "Dark", bg: "#0c0d0f", accent: "#8fb9a8", alt: "#5d8a79" },
  { id: "ocean", name: "Deep Ocean", group: "Dark", bg: "#07131d", accent: "#3cc4f4", alt: "#6d8cff" },
  { id: "ember", name: "Ember", group: "Dark", bg: "#150e0c", accent: "#ff8a4c", alt: "#ff5d73" },
  { id: "orchid", name: "Orchid", group: "Dark", bg: "#120c1c", accent: "#b78bff", alt: "#ff7ad9" },
  { id: "cloud", name: "Cloud", group: "Light", bg: "#eceff4", accent: "#4f6bed", alt: "#9aa9f5" },
  { id: "sage", name: "Sage", group: "Light", bg: "#edf3ee", accent: "#2f7d5b", alt: "#8bc3a4" },
  { id: "blush", name: "Blush", group: "Light", bg: "#f8eef0", accent: "#d6336c", alt: "#f4a3be" },
  { id: "lilac", name: "Lilac", group: "Light", bg: "#f0eefa", accent: "#6d4bd8", alt: "#b3a1f2" },
] as const;

export type PulseTheme = (typeof PULSE_THEMES)[number]["id"];
export type ThemeMode = "dark" | "light";
export const DEFAULT_THEME: PulseTheme = "obsidian";

export const PULSE_STYLES = [
  { id: "classic", name: "Classic", tagline: "Clean and flat" },
  { id: "glass", name: "Liquid Glass", tagline: "Frosted and luminous" },
  { id: "neu", name: "Neumorphism", tagline: "Soft and tactile" },
  { id: "clay", name: "Claymorphism", tagline: "Puffy and playful" },
  { id: "brutal", name: "Neo-Brutalism", tagline: "Bold and raw" },
] as const;
export type PulseStyle = (typeof PULSE_STYLES)[number]["id"];

export function isPulseTheme(value: unknown): value is PulseTheme {
  return typeof value === "string" && PULSE_THEMES.some(theme => theme.id === value);
}

export function themeMode(theme: PulseTheme): ThemeMode {
  return PULSE_THEMES.find(item => item.id === theme)?.group === "Light" ? "light" : "dark";
}

export function themeForMode(mode: ThemeMode): PulseTheme {
  return mode === "light" ? "cloud" : DEFAULT_THEME;
}

export function isPulseStyle(value: unknown): value is PulseStyle {
  return typeof value === "string" && PULSE_STYLES.some(style => style.id === value);
}
