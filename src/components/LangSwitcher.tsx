"use client";

import { useI18n } from "@/i18n/provider";
import { Locale } from "@/i18n/dictionaries";

export function LangSwitcher() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span className="gl-label">{t("language")}</span>
      <button
        onClick={() => setLocale("en")}
        className="gl-btn"
        style={{
          padding: "4px 10px",
          fontSize: "0.75rem",
          background: locale === "en" ? "var(--primary)" : undefined,
          color: locale === "en" ? "white" : undefined,
          borderColor: locale === "en" ? "var(--primary)" : undefined,
        }}
      >
        EN
      </button>
      <button
        onClick={() => setLocale("pt")}
        className="gl-btn"
        style={{
          padding: "4px 10px",
          fontSize: "0.75rem",
          background: locale === "pt" ? "var(--primary)" : undefined,
          color: locale === "pt" ? "white" : undefined,
          borderColor: locale === "pt" ? "var(--primary)" : undefined,
        }}
      >
        PT
      </button>
    </div>
  );
}
