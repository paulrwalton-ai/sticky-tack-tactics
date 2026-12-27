import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
// Bench'd: the oval scoreboard. `board` is the navy scoreboard panel, the one surface that carries the colour.
export const palette = {
  light: {
    background: "#f6f7f9",
    foreground: "#0a1026",
    card: "#ffffff",
    cardForeground: "#0a1026",
    primary: "#1463b8",
    primaryForeground: "#ffffff",
    secondary: "#e8ebf1",
    secondaryForeground: "#0a1026",
    muted: "#e8ebf1",
    mutedForeground: "#565d70",
    destructive: "#c8102e",
    destructiveForeground: "#ffffff",
    border: "#e1e4eb",
    input: "#e8ebf1",
    board: "#060a24",
    boardForeground: "#ffffff",
    boardMuted: "#a4aecc",
  },
  dark: {
    background: "#04061a",
    foreground: "#f2f5fb",
    card: "#0e1330",
    cardForeground: "#f2f5fb",
    primary: "#56a0e8",
    primaryForeground: "#04061a",
    secondary: "#171d3f",
    secondaryForeground: "#f2f5fb",
    muted: "#171d3f",
    mutedForeground: "#9aa3bd",
    destructive: "#ff6b6e",
    destructiveForeground: "#04061a",
    border: "#1f2648",
    input: "#171d3f",
    board: "#0e1330",
    boardForeground: "#ffffff",
    boardMuted: "#a4aecc",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
