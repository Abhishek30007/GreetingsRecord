export type ThemePresetId =
  | "sunset-gold"
  | "botanical-green"
  | "midnight-navy"
  | "festive-crimson"
  | "minimal-ivory";

export interface CardTheme {
  id: ThemePresetId;
  name: string;
  badge: string;
  outerBg: string;
  cardBg: string;
  headerBg: string;
  headerText: string;
  bodyText: string;
  mutedText: string;
  accentColor: string;
  borderColor: string;
}

export const CARD_THEMES: Record<ThemePresetId, CardTheme> = {
  "sunset-gold": {
    id: "sunset-gold",
    name: "Amber Parchment",
    badge: "Warm & Celebratory",
    outerBg: "#F7F2E8",
    cardBg: "#FFFDF9",
    headerBg: "#A16207",
    headerText: "#FFFFFF",
    bodyText: "#1C1917",
    mutedText: "#78716C",
    accentColor: "#B45309",
    borderColor: "#E7DCC8",
  },
  "botanical-green": {
    id: "botanical-green",
    name: "Botanical Sage",
    badge: "Fresh & Serene",
    outerBg: "#EEF3EE",
    cardBg: "#FCFDFC",
    headerBg: "#275340",
    headerText: "#FFFFFF",
    bodyText: "#1C1917",
    mutedText: "#6B726D",
    accentColor: "#2F664E",
    borderColor: "#D1DDD5",
  },
  "midnight-navy": {
    id: "midnight-navy",
    name: "Midnight Ink",
    badge: "Classic & Formal",
    outerBg: "#ECEFF4",
    cardBg: "#FCFDFF",
    headerBg: "#1E293B",
    headerText: "#FFFFFF",
    bodyText: "#0F172A",
    mutedText: "#64748B",
    accentColor: "#1E3A5F",
    borderColor: "#CBD5E1",
  },
  "festive-crimson": {
    id: "festive-crimson",
    name: "Wax Crimson",
    badge: "Joyful & Rich",
    outerBg: "#F7ECEE",
    cardBg: "#FFFCFC",
    headerBg: "#881D2B",
    headerText: "#FFFFFF",
    bodyText: "#1C1917",
    mutedText: "#78716C",
    accentColor: "#9B2335",
    borderColor: "#E8CFD4",
  },
  "minimal-ivory": {
    id: "minimal-ivory",
    name: "Studio Ivory",
    badge: "Editorial & Modern",
    outerBg: "#F0EEE9",
    cardBg: "#FFFFFF",
    headerBg: "#18181B",
    headerText: "#FFFFFF",
    bodyText: "#18181B",
    mutedText: "#71717A",
    accentColor: "#27272A",
    borderColor: "#DEDAD2",
  },
};

export const EVENT_TYPES = [
  "Birthday",
  "Anniversary",
  "Wedding",
  "Congratulations",
  "Thank You",
  "Holiday / Festival",
  "Farewell",
  "New Year",
  "Custom Event",
] as const;

export const GREETING_TONES = [
  "Warm & Heartfelt",
  "Playful & Humorous",
  "Formal & Respectful",
  "Poetic & Inspiring",
  "Short & Sweet",
] as const;

export function getCardTheme(preset?: string | null): CardTheme {
  if (preset && preset in CARD_THEMES) {
    return CARD_THEMES[preset as ThemePresetId];
  }
  return CARD_THEMES["sunset-gold"];
}
