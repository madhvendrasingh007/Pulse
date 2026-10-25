// FILE NAME: src/lib/pulse/themes.ts

export const PULSE_THEMES = [
  { id: "obsidian", name: "Obsidian", group: "Dark", bg: "#101113", accent: "#9bc7b3" },
  { id: "gold", name: "Noir Gold", group: "Dark", bg: "#151412", accent: "#c6b287" },
  { id: "midnight", name: "Midnight", group: "Dark", bg: "#0b1221", accent: "#8eafff" },
  { id: "emerald", name: "Emerald", group: "Dark", bg: "#0c1713", accent: "#61d2a6" },
  { id: "plum", name: "Plum Dusk", group: "Dark", bg: "#17101b", accent: "#d7a0f0" },
  { id: "nord", name: "Nord", group: "Dark", bg: "#2e3440", accent: "#9bd1dc" },
  { id: "dracula", name: "Dracula", group: "Dark", bg: "#282a36", accent: "#c6a0ff" },
  { id: "catppuccin", name: "Catppuccin", group: "Dark", bg: "#1e1e2e", accent: "#cba6f7" },
  { id: "ivory", name: "Ivory Luxe", group: "Light", bg: "#f2eee6", accent: "#92703d" },
  { id: "cloud", name: "Cloud", group: "Light", bg: "#edf1f6", accent: "#526bd4" },
] as const;

export type PulseTheme = (typeof PULSE_THEMES)[number]["id"];
export type ThemeMode = "dark" | "light";
export const DEFAULT_THEME: PulseTheme = "obsidian";

export const PULSE_STYLES = [
  { id: "classic", name: "Classic" },
  { id: "glass", name: "Liquid Glass" },
  { id: "neu", name: "Neumorphism" },
  { id: "clay", name: "Claymorphism" },
  { id: "brutal", name: "Neo-Brutalism" },
] as const;
export type PulseStyle = (typeof PULSE_STYLES)[number]["id"];

export function isPulseTheme(value: unknown): value is PulseTheme {
  return typeof value === "string" && PULSE_THEMES.some(theme => theme.id === value);
}

export function themeMode(theme: PulseTheme): ThemeMode {
  return PULSE_THEMES.find(item => item.id === theme)?.group === "Light" ? "light" : "dark";
}

export function themeForMode(mode: ThemeMode): PulseTheme {
  return mode === "light" ? "ivory" : DEFAULT_THEME;
}

export function isPulseStyle(value: unknown): value is PulseStyle {
  return typeof value === "string" && PULSE_STYLES.some(style => style.id === value);
}
