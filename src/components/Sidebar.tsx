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

export function Sidebar() {
  const { t } = useI18n();
  const pathname = usePathname();

  function isActive(item: string): boolean {
    if (item === "dashboard") return pathname === "/";
    return pathname === `/${item}`;
  }

  return (
    <aside
      className="gl-sidebar"
      style={{
        width: 240,
        minHeight: "100vh",
        background: "var(--surface)",
        borderRight: "1px solid var(--border)",
        padding: "24px 0",
        display: "flex",
        flexDirection: "column",
        position: "fixed",
        left: 0,
        top: 0,
        bottom: 0,
        zIndex: 10,
      }}
    >
      {/* Logo */}
      <div style={{ padding: "0 24px", marginBottom: 32 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: "var(--primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontWeight: 700,
              fontSize: "0.875rem",
            }}
          >
            G
          </div>
          <span
            style={{
              fontFamily: "var(--font-sans)",
              fontWeight: 700,
              fontSize: "1.125rem",
              color: "var(--fg)",
              letterSpacing: "-0.01em",
            }}
          >
            Glicemia
          </span>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "0 12px" }}>
        {NAV_ITEMS.map((item) => {
          const active = isActive(item);
          return (
            <a
              key={item}
              href={item === "dashboard" ? "/" : `/${item}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 12px",
                borderRadius: "var(--radius-md)",
                textDecoration: "none",
                color: active ? "var(--primary)" : "var(--fg-muted)",
                background: active ? "var(--primary-tint)" : "transparent",
                fontWeight: active ? 600 : 400,
                fontSize: "0.875rem",
                marginBottom: 2,
                transition: "all var(--dur-base) var(--ease-out)",
              }}
            >
              <span style={{ fontSize: "1.125rem", width: 20, textAlign: "center" }}>
                {NAV_ICONS[item]}
              </span>
              {t(item)}
            </a>
          );
        })}
      </nav>

      {/* Bottom */}
      <div style={{ padding: "0 24px", borderTop: "1px solid var(--border)", paddingTop: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              background: "var(--gluc-in-range)",
              display: "inline-block",
            }}
          />
          <span className="gl-label">Dexcom G7</span>
        </div>
      </div>
    </aside>
  );
}
