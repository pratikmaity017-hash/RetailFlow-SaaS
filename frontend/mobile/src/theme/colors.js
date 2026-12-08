const sharedColors = {
  primary: "#635BFF",
  accent: "#19C6B4",

  success: "#16A783",
  warning: "#E9A23B",
  danger: "#E05265",
  info: "#3987E8",

  white: "#FFFFFF",
  black: "#000000",

  overlay: "rgba(10, 16, 35, 0.48)",
  transparent: "transparent",
};

export const lightColors = {
  ...sharedColors,

  background: "#F2F4FC",
  backgroundSecondary: "#E9EDFA",

  surface: "#FFFFFF",
  surfaceSecondary: "#F7F8FE",
  surfaceLight: "#FFFFFF",

  glass: "rgba(255, 255, 255, 0.68)",
  glassStrong: "rgba(255, 255, 255, 0.86)",
  glassBorder: "rgba(255, 255, 255, 0.85)",

  primarySoft: "#EAE9FF",
  accentSoft: "#E1F8F4",

  text: "#171A2C",
  textPrimary: "#171A2C",
  textSecondary: "#68708A",
  textMuted: "#9299AD",
  textInverse: "#FFFFFF",

  border: "rgba(105, 115, 155, 0.16)",
  borderStrong: "rgba(105, 115, 155, 0.28)",

  input: "rgba(255, 255, 255, 0.82)",
  inputBorder: "rgba(105, 115, 155, 0.20)",

  shadow: "rgba(37, 45, 90, 0.10)",
  glow: "rgba(99, 91, 255, 0.16)",

  chartGrid: "rgba(105, 115, 155, 0.14)",
  chartPrimary: "#635BFF",
  chartSecondary: "#19B89F",
};

export const darkColors = {
  ...sharedColors,

  primary: "#928BFF",
  accent: "#42DCC8",

  background: "#090D1B",
  backgroundSecondary: "#10172A",

  surface: "#151D32",
  surfaceSecondary: "#1C2740",
  surfaceLight: "#202B45",

  glass: "rgba(24, 34, 57, 0.72)",
  glassStrong: "rgba(29, 41, 68, 0.90)",
  glassBorder: "rgba(148, 163, 210, 0.16)",

  primarySoft: "rgba(146, 139, 255, 0.16)",
  accentSoft: "rgba(66, 220, 200, 0.12)",

  text: "#F5F6FF",
  textPrimary: "#F5F6FF",
  textSecondary: "#A7B0C8",
  textMuted: "#77839F",
  textInverse: "#090D1B",

  border: "rgba(148, 163, 210, 0.14)",
  borderStrong: "rgba(148, 163, 210, 0.25)",

  input: "rgba(29, 41, 68, 0.82)",
  inputBorder: "rgba(148, 163, 210, 0.20)",

  shadow: "rgba(0, 0, 0, 0.28)",
  glow: "rgba(146, 139, 255, 0.20)",

  chartGrid: "rgba(148, 163, 210, 0.12)",
  chartPrimary: "#928BFF",
  chartSecondary: "#42DCC8",
};
