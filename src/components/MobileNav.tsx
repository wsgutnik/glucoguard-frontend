"use client";

import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/provider";

const NAV_ITEMS = ["dashboard", "reports", "alerts", "meals", "devices", "settings"] as const;
const NAV_ICONS: Record<string, string> = {
  dashboard: "⊞",
  reports: "⬒",
  alerts: "⟡",
  meals: "◉",
  devices: "◎",

  settings: "⚙",
};

export function MobileNav() {
  const { t } = useI18n();
  const pathname = usePathname();

  function isActive(item: string): boolean {
    if (item === "dashboard") return pathname === "/";
    return pathname === `/${item}`;
  }

  return (
    <nav
      className="gl-mobile-nav"
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        background: "var(--surface)",
        borderTop: "1px solid var(--border)",
        display: "flex",
        justifyContent: "space-around",
        alignItems: "center",
        padding: "8px 0",
        paddingBottom: "calc(env(safe-area-inset-bottom, 8px) + 8px)",
        boxShadow: "0 -1px 8px rgba(11,26,28,0.06)",
      }}
    >
      {NAV_ITEMS.map((item) => {
        const active = isActive(item);
        return (
          <a
            key={item}
            href={item === "dashboard" ? "/" : `/${item}`}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 2,
              padding: "4px 0",
              textDecoration: "none",
              color: active ? "var(--primary)" : "var(--fg-faint)",
              fontSize: "0.625rem",
              fontWeight: active ? 600 : 400,
              transition: "color var(--dur-base) var(--ease-out)",
              minWidth: 44,
            }}
          >
            <span style={{ fontSize: "1.25rem", lineHeight: 1 }}>{NAV_ICONS[item]}</span>
            <span>{t(item)}</span>
          </a>
        );
      })}
    </nav>
  );
}
