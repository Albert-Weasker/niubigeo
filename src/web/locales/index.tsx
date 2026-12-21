import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import en from "./en.json";
import zhCN from "./zh-CN.json";
import ptBR from "./pt-BR.json";

export type Locale = "en" | "zh-CN" | "pt-BR";
export type MessageKey = keyof typeof en;

const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = {
  en,
  "zh-CN": zhCN,
  "pt-BR": ptBR,
};

const STORAGE_KEY = "niubigeo_locale";

export function detectInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "zh-CN" || saved === "pt-BR") {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  if (typeof navigator !== "undefined") {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const raw of langs) {
      const lower = String(raw || "").toLowerCase();
      if (lower.startsWith("zh")) return "zh-CN";
      if (lower.startsWith("pt")) return "pt-BR";
      if (lower.startsWith("en")) return "en";
    }
  }
  return "en";
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: MessageKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectInitialLocale);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: (key) => DICTIONARIES[locale][key] ?? DICTIONARIES.en[key] ?? key,
    }),
    [locale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
