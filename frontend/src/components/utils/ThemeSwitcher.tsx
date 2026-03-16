import { useGlobal } from "@/contexts/GlobalContext";

export type Theme = "system" | "light" | "dark";

const themeOptions: { value: Theme; icon: string; label: string }[] = [
  { value: "system", icon: "settings_suggest", label: "System" },
  { value: "light", icon: "light_mode", label: "Light" },
  { value: "dark", icon: "dark_mode", label: "Dark" },
];

export default function ThemeSwitcher() {
  const { theme, setTheme } = useGlobal();
  const current = themeOptions.find((o) => o.value === theme) ?? themeOptions[0];

  return (
    <button
      onClick={() => {
        const idx = themeOptions.findIndex((o) => o.value === theme);
        const next = themeOptions[(idx + 1) % themeOptions.length];
        setTheme(next.value);
      }}
      className="btn p-1 px-2"
      aria-label={`Theme: ${current.label}`}
      title={`Theme: ${current.label}`}
    >
      <span className="material-symbols-outlined text-xl">
        {current.icon}
      </span>
    </button>
  );
}
