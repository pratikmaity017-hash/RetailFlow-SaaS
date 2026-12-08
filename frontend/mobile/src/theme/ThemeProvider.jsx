import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";

import { lightColors, darkColors } from "./colors";

const ThemeContext = createContext(null);
const THEME_STORAGE_KEY = "retailflow_theme_mode";

const isValidThemeMode = (mode) =>
  mode === "light" || mode === "dark" || mode === "system";

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();

  const [themeMode, setThemeModeState] = useState("system");

  useEffect(() => {
    let isMounted = true;

    async function loadThemePreference() {
      try {
        const savedMode = await SecureStore.getItemAsync(THEME_STORAGE_KEY);

        if (isMounted && isValidThemeMode(savedMode)) {
          setThemeModeState(savedMode);
        }
      } catch (error) {
        console.warn("Unable to load theme preference:", error);
      }
    }

    loadThemePreference();

    return () => {
      isMounted = false;
    };
  }, []);

  const setThemeMode = useCallback(async (mode) => {
    if (!isValidThemeMode(mode)) return;

    setThemeModeState(mode);

    try {
      await SecureStore.setItemAsync(THEME_STORAGE_KEY, mode);
    } catch (error) {
      console.warn("Unable to save theme preference:", error);
    }
  }, []);

  const isDark =
    themeMode === "dark" || (themeMode === "system" && systemScheme === "dark");

  const colors = isDark ? darkColors : lightColors;

  const toggleTheme = useCallback(() => {
    const nextMode = isDark ? "light" : "dark";
    setThemeMode(nextMode);
  }, [isDark, setThemeMode]);

  const value = useMemo(
    () => ({
      colors,
      isDark,
      themeMode,
      setThemeMode,
      toggleTheme,
    }),
    [colors, isDark, themeMode, setThemeMode, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useAppTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useAppTheme must be used inside ThemeProvider");
  }

  return context;
}
