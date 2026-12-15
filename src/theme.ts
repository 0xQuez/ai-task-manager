/**
 * "Late-night notebook" design tokens: a warm near-black canvas with a faint ordered-dither
 * texture, where one pastel-yellow accent marks the next action and completed work.
 * Dark only. See the README "Design system" note.
 */
export const colors = {
  // Legacy keys, remapped to the dark palette (card = surface, primary = accent, muted = textMuted).
  bg: "#0E0F0C",
  card: "#171814",
  text: "#F2F0E6",
  muted: "#A3A396",
  border: "#2C2E27",
  primary: "#F3E38F",
  danger: "#FF8A7A",
  high: "#FF8A7A",
  medium: "#F2C46B",
  low: "#B4B8C4",

  // New tokens.
  surface: "#171814",
  surfaceRaised: "#20221C",
  borderStrong: "#6B6E62",
  textMuted: "#A3A396",
  textFaint: "#7C7D72", // placeholders only
  accent: "#F3E38F",
  accentPressed: "#E3D177",
  accentSoft: "#2A2817",
  onAccent: "#16160A",
  dangerSurface: "#3A1A17",
  success: "#9BD4A5",

  // Tinted chip backgrounds, paired with high / medium / low (and statusInProgress).
  highBg: "#33191A",
  mediumBg: "#2E2414",
  lowBg: "#23252B",
  statusInProgress: "#9CC3F0",
  statusInProgressBg: "#17222E",

  // Translucent danger borders (about 40% and 35% alpha).
  dangerBorder: "rgba(255,138,122,0.40)",
  dangerBorderSoft: "rgba(255,138,122,0.35)",
  dangerBorderAction: "rgba(255,138,122,0.45)",
} as const;

export const radius = { card: 12, control: 10, chip: 999, checkbox: 7 } as const;

/** System font stack on web; native uses the platform font by default. */
export const fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif';
