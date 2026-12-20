import { Sun, Moon, Monitor } from "lucide-react";
import { motion } from "motion/react";
import { useTheme } from "../../context/ThemeContext";

export default function ThemeSwitcher() {

  const {
    theme,
    setTheme,
    animationsEnabled
  } = useTheme();

  const options = [
    {
      value: "light",
      label: "Light mode",
      icon: Sun
    },
    {
      value: "dark",
      label: "Dark mode",
      icon: Moon
    },
    {
      value: "system",
      label: "System theme",
      icon: Monitor
    }
  ];

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center gap-1 rounded-xl p-1"
      style={{
        background: "var(--spl-surface)",
        border: "1px solid var(--spl-border)"
      }}
    >
      {options.map(({ value, label, icon: Icon }) => (

        <motion.button
          key={value}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={theme === value}
          onClick={() => setTheme(value)}
          whileTap={
            animationsEnabled ? { scale: 0.9 } : undefined
          }
          className="relative rounded-lg p-2.5"
          style={{
            color:
              theme === value
                ? "var(--spl-primary)"
                : "var(--spl-text-muted)"
          }}
        >
          {theme === value && (
            <motion.span
              layoutId={
                animationsEnabled
                  ? "theme-active-indicator"
                  : undefined
              }
              className="absolute inset-0 rounded-lg"
              style={{
                background: "var(--spl-primary-soft)"
              }}
            />
          )}

          <Icon size={18} className="relative z-10" />

        </motion.button>

      ))}
    </div>
  );
}