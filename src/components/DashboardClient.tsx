"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { LangSwitcher } from "@/components/LangSwitcher";
import { MobileNav } from "@/components/MobileNav";
import { GlucoseHero } from "@/components/GlucoseHero";
import { SparklineChart } from "@/components/SparklineChart";
import { StatsGrid } from "@/components/StatsGrid";
import { PumpIobCard } from "@/components/PumpIobCard";
import LatestMealTracker from "@/components/LatestMealTracker";
import { API } from "@/lib/api";
import { type Dashboard, fmtTime, fmtTimeShort, trendArrow, glucoseClass, toUtcIso } from "@/lib/api";

interface Snooze {
  alert_type: string | null;
  until_ts: string;
}

const TREND_KEYS: Record<string, string> = {
  doubleUp: "risingVeryFast", singleUp: "risingFast", fortyFiveUp: "rising",
  flat: "stable", fortyFiveDown: "falling", singleDown: "fallingFast", doubleDown: "fallingVeryFast",
};

export default function DashboardClient({ data }: { data: Dashboard | null }) {
  const { t, locale } = useI18n();
  const [snoozes, setSnoozes] = useState<Snooze[]>([]);
  // Live-refresh the whole dashboard so glucose AND the computed IOB estimate
  // stay near-real-time (insulin decays continuously; new boluses land within
  // one pump-sync cycle). Seeded from the server-rendered payload.
  const [live, setLive] = useState<Dashboard | null>(data);

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const [snoozeRes, dashRes] = await Promise.all([
          fetch(`${API}/alerts?hours=1`),
          fetch(`${API}/dashboard`, { cache: "no-store" }),
        ]);
        if (!cancelled && snoozeRes.ok) {
          setSnoozes((await snoozeRes.json()).snoozes || []);
        }
        if (!cancelled && dashRes.ok) {
          setLive(await dashRes.json());
        }
      } catch {
        // silently handle — keep last good data
      }
    }
    refresh();
    const interval = setInterval(refresh, 60000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  const view = live ?? data;

  if (!view) {
    return (
      <div style={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar />
        <main className="gl-main" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "3rem", marginBottom: 16 }}>⚠</div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 8 }}>{t("unableToConnect")}</h1>
            <p className="gl-body">{t("checkCompanion")}</p>
          </div>
        </main>
      </div>
    );
  }

  const { latest_reading, recent_readings, today_stats, connection, pump } = view;
  const latestSnoozeUntil = snoozes.length > 0
    ? snoozes.reduce((max, s) => (s.until_ts > max ? s.until_ts : max), snoozes[0].until_ts)
    : null;

  return (
    <div className="gl-page">
      <Sidebar />

      <main className="gl-main">
        {/* Header */}
        <div className="gl-page-header">
          <div>
            <h1 style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: "1.75rem", color: "var(--fg)", letterSpacing: "-0.01em" }}>
              {t("dashboard")}
            </h1>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: connection.connected ? "var(--gluc-in-range)" : "var(--gluc-low)", display: "inline-block" }} />
              <span style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)" }}>
                {connection.connected ? t("connected") : t("disconnected")} · Dexcom G7
              </span>
              {latestSnoozeUntil && (
                <a
                  href="/alerts"
                  className="gl-badge"
                  style={{ background: "var(--surface-sunken)", color: "var(--fg-muted)", textDecoration: "none" }}
                >
                  🔕 {t("snoozedUntil")} {fmtTime(toUtcIso(latestSnoozeUntil))}
                </a>
              )}
            </div>
          </div>
          <LangSwitcher />
        </div>

        {/* Disconnected banner */}
        {!connection.connected && (
          <div style={{
            padding: "14px 20px",
            borderRadius: "var(--radius-md)",
            background: "rgba(239, 68, 68, 0.06)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            marginBottom: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: "1.25rem" }}>⚠️</span>
              <div>
                <p style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--gluc-low)", lineHeight: 1.3 }}>
                  {typeof window !== "undefined" && localStorage.getItem("gl-lang") === "en"
                    ? "Dexcom disconnected"
                    : "Dexcom desconectado"}
                </p>
                <p style={{ fontSize: "0.75rem", color: "var(--fg-subtle)", marginTop: 2 }}>
                  {typeof window !== "undefined" && localStorage.getItem("gl-lang") === "en"
                    ? "Reconnect to resume glucose monitoring"
                    : "Reconecte para retomar o monitoramento de glicose"}
                </p>
              </div>
            </div>
            <a
              href={`${API}/auth/start`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 20px",
                borderRadius: "var(--radius-md)",
                background: "var(--primary)",
                color: "white",
                fontSize: "0.8125rem",
                fontWeight: 600,
                textDecoration: "none",
                transition: "opacity 0.2s",
              }}
            >
              ◎ {typeof window !== "undefined" && localStorage.getItem("gl-lang") === "en" ? "Connect Dexcom" : "Conectar Dexcom"}
            </a>
          </div>
        )}

        {/* Hero + Sparkline */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 16, marginBottom: 24 }}>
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

        {/* Pump IOB card (Tandem Mobi) — always-on, informational only.
            `pump` is computed continuously from bolus decay (see
            companion/glucacon/iob.js) and is null ONLY when there's no pump
            bolus history at all; it is never hidden merely for staleness —
            insulin keeps decaying between syncs, so the IOB estimate stays
            valid (sync_stale just adds a subtle caption inside the card). */}
        {pump && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
              gap: 12,
              marginBottom: 24,
            }}
          >
            <PumpIobCard pump={pump} locale={locale} t={t} />
          </div>
        )}

        {/* Latest Meal Tracker */}
        <LatestMealTracker currentGlucose={latest_reading?.value ?? null} />

        {/* Recent Readings Table */}
        {recent_readings.length > 0 && (
          <div className="gl-card" style={{ padding: 20 }}>
            <p className="gl-label" style={{ marginBottom: 16 }}>
              {t("recentReadings").toUpperCase()}
            </p>
            <div className="gl-table-scroll" style={{ maxHeight: 320, overflowY: "auto" }}>
              <table style={{ width: "100%", minWidth: 280, borderCollapse: "collapse" }}>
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
      <MobileNav />
    </div>
  );
}
