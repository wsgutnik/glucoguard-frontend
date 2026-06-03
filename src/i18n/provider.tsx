"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { dictionaries, type Locale } from "@/i18n/dictionaries";

interface I18nContextType {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextType | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("glicemia-locale");
      if (stored === "pt" || stored === "en") return stored;
      const nav = navigator.language;
      if (nav.startsWith("pt")) return "pt";
    }
    return "en";
  });

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    if (typeof window !== "undefined") localStorage.setItem("glicemia-locale", l);
  }, []);

  const t = useCallback(
    (key: string) => {
      const dict = dictionaries[locale] as Record<string, string>;
      return dict[key] ?? (dictionaries.en as Record<string, string>)[key] ?? key;
    },
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
