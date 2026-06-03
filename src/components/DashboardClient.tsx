"use client";

import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { LangSwitcher } from "@/components/LangSwitcher";
import { GlucoseHero } from "@/components/GlucoseHero";
import { SparklineChart } from "@/components/SparklineChart";
import { StatsGrid } from "@/components/StatsGrid";
import { type Dashboard, fmtTime, fmtTimeShort, trendArrow, glucoseClass } from "@/lib/api";

const TREND_KEYS: Record<string, string> = {
  doubleUp: "risingVeryFast", singleUp: "risingFast", fortyFiveUp: "rising",
  flat: "stable", fortyFiveDown: "falling", singleDown: "fallingFast", doubleDown: "fallingVeryFast",
};

export default function DashboardClient({ data }: { data: Dashboard | null }) {
  const { t } = useI18n();

  if (!data) {
    return (
      <div style={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar />
        <main style={{ marginLeft: 240, flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "3rem", marginBottom: 16 }}>⚠</div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 8 }}>{t("unableToConnect")}</h1>
            <p className="gl-body">{t("checkCompanion")}</p>
          </div>
        </main>
      </div>
    );
  }

  const { latest_reading, recent_readings, today_stats, connection } = data;

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "var(--bg)" }}>
      <Sidebar />

      <main style={{ marginLeft: 240, flex: 1, padding: 32, maxWidth: 1100 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
          <div>
            <h1 style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: "1.75rem", color: "var(--fg)", letterSpacing: "-0.01em" }}>
              {t("dashboard")}
            </h1>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: connection.connected ? "var(--gluc-in-range)" : "var(--gluc-low)", display: "inline-block" }} />
              <span style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)" }}>
                {connection.connected ? t("connected") : t("disconnected")} · Dexcom G7
              </span>
            </div>
          </div>
          <LangSwitcher />
        </div>

        {/* Hero + Sparkline */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
          {latest_reading ? (
            <GlucoseHero
              reading={latest_reading}
              lastUpdated={`${t("lastUpdated")} · ${fmtTime(latest_reading.display_time)}`}
              t={t}
            />
          ) : (
            <div className="gl-card" style={{ padding: 32 }}>
              <p className="gl-body">{t("noReadings")}</p>
            </div>
          )}

          <SparklineChart readings={recent_readings} />
        </div>

        {/* Stats */}
        {today_stats && (
          <div style={{ marginBottom: 24 }}>
            <p className="gl-label" style={{ marginBottom: 12 }}>
              {t("todayStats").toUpperCase()}
            </p>
            <StatsGrid stats={today_stats} t={t} />
          </div>
        )}

        {/* Recent Readings Table */}
        {recent_readings.length > 0 && (
          <div className="gl-card" style={{ padding: 20 }}>
            <p className="gl-label" style={{ marginBottom: 16 }}>
              {t("recentReadings").toUpperCase()}
            </p>
            <div style={{ maxHeight: 320, overflowY: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th className="gl-label" style={{ textAlign: "left", padding: "8px 12px" }}>TIME</th>
                    <th className="gl-label" style={{ textAlign: "right", padding: "8px 12px" }}>MG/DL</th>
                    <th className="gl-label" style={{ textAlign: "center", padding: "8px 12px" }}>TREND</th>
                  </tr>
                </thead>
                <tbody>
                  {recent_readings
                    .slice()
                    .reverse()
                    .map((r, i) => (
                      <tr
                        key={i}
                        style={{
                          borderBottom: "1px solid var(--border-faint)",
                          transition: "background var(--dur-base) var(--ease-out)",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-sunken)")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        <td style={{ padding: "8px 12px", fontSize: "0.8125rem", color: "var(--fg-subtle)" }}>
                          {fmtTimeShort(r.time)}
                        </td>
                        <td
                          style={{
                            padding: "8px 12px",
                            textAlign: "right",
                            fontFamily: "var(--font-sans)",
                            fontWeight: 700,
                            fontVariantNumeric: "tabular-nums",
                            color: `var(--gluc-${r.level === "in_range" ? "in-range" : r.level})`,
                          }}
                        >
                          {r.value}
                        </td>
                        <td style={{ padding: "8px 12px", textAlign: "center" }}>
                          <span style={{ fontSize: "0.875rem" }}>{trendArrow(r.trend)}</span>
                          <span style={{ fontSize: "0.6875rem", color: "var(--fg-subtle)", marginLeft: 6 }}>
                            {t(TREND_KEYS[r.trend] || "stable")}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer */}
        <p style={{ textAlign: "center", fontSize: "0.6875rem", color: "var(--fg-faint)", marginTop: 40 }}>
          Glicemia · {t("footerText")} · {new Date().getFullYear()}
        </p>
      </main>
    </div>
  );
}
