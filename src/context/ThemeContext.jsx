import {
  createContext,
  useContext,
  useState,
  useEffect
} from "react";

import { MotionConfig } from "motion/react";

const ThemeContext = createContext(null);

const THEME_KEY = "SPL_CRICKET_THEME";
const ANIMATION_KEY = "SPL_CRICKET_ANIMATIONS";

function readPreference(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Continue if local storage is unavailable.
  }
}

export function ThemeProvider({ children }) {

  const [theme, setTheme] = useState(() => {
    const saved = readPreference(THEME_KEY, "dark");

    return ["light", "dark", "system"].includes(saved)
      ? saved
      : "dark";
  });

  const [systemTheme, setSystemTheme] = useState(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light"
  );

  const [animationsEnabled, setAnimationsEnabled] = useState(
    () => readPreference(ANIMATION_KEY, "true") === "true"
  );

  const resolvedTheme =
    theme === "system" ? systemTheme : theme;

  const isDark = resolvedTheme === "dark";

  // Listen for operating system theme changes.
  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );

    function handleChange(event) {
      setSystemTheme(event.matches ? "dark" : "light");
    }

    mediaQuery.addEventListener("change", handleChange);

    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  // Apply theme globally.
  useEffect(() => {
    const root = document.documentElement;

    root.classList.toggle("dark", isDark);
    root.dataset.theme = resolvedTheme;
    root.style.colorScheme = resolvedTheme;

    savePreference(THEME_KEY, theme);

  }, [theme, resolvedTheme, isDark]);

  // Save animation preferences.
  useEffect(() => {
    document.documentElement.dataset.animations =
      animationsEnabled ? "enabled" : "disabled";

    savePreference(
      ANIMATION_KEY,
      String(animationsEnabled)
    );

  }, [animationsEnabled]);

  function changeTheme(value) {
    if (["light", "dark", "system"].includes(value)) {
      setTheme(value);
    }
  }

  function toggleTheme() {
    setTheme(isDark ? "light" : "dark");
  }

  function toggleAnimations() {
    setAnimationsEnabled(previous => !previous);
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        isDark,
        setTheme: changeTheme,
        toggleTheme,
        animationsEnabled,
        setAnimationsEnabled,
        toggleAnimations
      }}
    >
      <MotionConfig
        reducedMotion={animationsEnabled ? "user" : "always"}
        transition={
          animationsEnabled
            ? { duration: 0.25 }
            : { duration: 0 }
        }
      >
        {children}
      </MotionConfig>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error(
      "useTheme must be used inside ThemeProvider"
    );
  }

  return context;
}