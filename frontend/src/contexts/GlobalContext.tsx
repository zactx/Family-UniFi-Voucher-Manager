"use client";

import { Theme } from "@/components/utils/ThemeSwitcher";
import { useServerEvents } from "@/hooks/useServerEvents";
import { AuthUser } from "@/types/auth";
import { api } from "@/utils/api";
import {
  generateWifiConfig,
  generateWiFiQRString,
  WifiConfig,
} from "@/utils/wifi";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

type GlobalContextType = {
  wifiConfig: WifiConfig | null;
  wifiString: string | null;
  theme: Theme;
  setTheme: (t: Theme) => void;
  user: AuthUser | null;
  userLoading: boolean;
  logout: () => Promise<void>;
};

const GlobalContext = createContext<GlobalContextType | undefined>(undefined);

export const GlobalProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [wifiConfig, setWifiConfig] = useState<WifiConfig | null>(null);
  const [wifiString, setWifiString] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>("system");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userLoading, setUserLoading] = useState(true);
  useServerEvents();

  // Fetch current user on mount
  useEffect(() => {
    api
      .getMe()
      .then((u) => setUser(u))
      .catch(() => setUser(null))
      .finally(() => setUserLoading(false));
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    window.location.href = "/login";
  }, []);

  // WiFi setup
  useEffect(() => {
    try {
      const cfg = generateWifiConfig();
      const str = cfg ? generateWiFiQRString(cfg) : null;
      setWifiConfig(cfg);
      setWifiString(str);
    } catch (e) {
      console.warn(`Could not generate WiFi configuration: ${e}`);
    }
  }, []);

  // Load theme on mount
  useEffect(() => {
    const stored = localStorage.getItem("theme") as Theme | null;
    if (stored) setTheme(stored);
  }, []);

  // Apply theme when changed
  useEffect(() => {
    const html = document.documentElement;
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

    const apply = () => {
      if (isSafari) html.classList.add("transition-disabled");

      const isDark = theme === "dark" || (theme === "system" && mql.matches);
      html.classList.toggle("dark", isDark);
      localStorage.setItem("theme", theme);

      if (isSafari) {
        requestAnimationFrame(() => {
          setTimeout(() => html.classList.remove("transition-disabled"), 150);
        });
      }
    };

    apply();
    mql.addEventListener("change", apply);
    return () => mql.removeEventListener("change", apply);
  }, [theme]);

  return (
    <GlobalContext.Provider
      value={{
        wifiConfig,
        wifiString,
        theme,
        setTheme,
        user,
        userLoading,
        logout,
      }}
    >
      {children}
    </GlobalContext.Provider>
  );
};

export const useGlobal = () => {
  const ctx = useContext(GlobalContext);
  if (!ctx) throw new Error("useGlobal must be used within GlobalProvider");
  return ctx;
};
