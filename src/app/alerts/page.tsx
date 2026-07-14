"use client";

import { useEffect, useState, useMemo } from "react";
import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { LangSwitcher } from "@/components/LangSwitcher";
import { API, glucoseColor, fmtTime } from "@/lib/api";

type AlertFilter = "all" | "low" | "high" | "urgent";

interface GlucoseAlert {
  id?: string;
  type: string; // "low", "high", "urgent_low", "urgent_high", "rapid_drop", "rapid_rise"
  value: number;
  message: string;
  timestamp: string;
  severity: "critical" | "warning" | "info";
}

const ALERT_ICONS: Record<string, string> = {
  low: "↓",
  urgent_low: "⇓",
  high: "↑",
  urgent_high: "⇑",
  rapid_drop: "⤵",
  rapid_rise: "⤴",
};

function severityColor(severity: string): { bg: string; fg: string } {
  switch (severity) {
    case "critical":
      return { bg: "var(--gluc-urgent-low-tint)", fg: "var(--gluc-urgent-low)" };
    case "warning":
      return { bg: "var(--gluc-high-tint)", fg: "var(--gluc-high)" };
    default:
      return { bg: "var(--teal-50)", fg: "var(--teal-700)" };
  }
}

function alertTypeCategory(type: string): "low" | "high" | "urgent" {
  if (type.includes("urgent")) return "urgent";
  if (type.includes("low") || type.includes("drop")) return "low";
  return "high";
}

export default function AlertsPage() {
  const { t } = useI18n();
  const locale = typeof window !== "undefined" ? (localStorage.getItem("gl-lang") || "pt") : "pt";
  const [alerts, setAlerts] = useState<GlucoseAlert[]>([]);
  const [filter, setFilter] = useState<AlertFilter>("all");
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [newAlertIds, setNewAlertIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    async function fetchAlerts() {
      setLoading(true);
      try {
        const res = await fetch(`${API}/alerts`);
        if (res.ok) {
          const data = await res.json();
          const incoming: GlucoseAlert[] = data.alerts || data || [];
          // Detect new alerts
          const existingIds = new Set(alerts.map(a => a.id || `${a.timestamp}-${a.value}`));
          const newIds = new Set<string>();
          incoming.forEach(a => {
            const key = a.id || `${a.timestamp}-${a.value}`;
            if (!existingIds.has(key)) newIds.add(key);
          });
          if (newIds.size > 0) {
            setNewAlertIds(newIds);
            // Clear highlight after 5 seconds
            setTimeout(() => setNewAlertIds(new Set()), 5000);
          }
          setAlerts(incoming);
          setLastRefresh(new Date());
        }
      } catch {
        // silently handle
      } finally {
        setLoading(false);
      }
    }
    fetchAlerts();
    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchAlerts, 30000);
    return () => clearInterval(interval);
  }, []);

  const filtered = useMemo(() => {
    if (filter === "all") return alerts;
    return alerts.filter((a) => {
      const cat = alertTypeCategory(a.type);
      return cat === filter;
    });
  }, [alerts, filter]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const todayCount = alerts.filter((a) => a.timestamp.slice(0, 10) === todayStr).length;
  const weekCount = alerts.filter((a) => a.timestamp >= weekAgo).length;

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = { low: 0, high: 0, urgent: 0 };
    for (const a of alerts) {
      const cat = alertTypeCategory(a.type);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [alerts]);

  const filterButtons: { key: AlertFilter; label: string }[] = [
    { key: "all", label: t("allAlerts") },
    { key: "low", label: t("lowAlerts") },
    { key: "high", label: t("highAlerts") },
    { key: "urgent", label: t("urgentAlerts") },
  ];

  return (
    <div className="gl-page">
      <Sidebar />

      <main className="gl-main" style={{ maxWidth: 1100 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
          <div>
            <h1 style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: "1.75rem", color: "var(--fg)", letterSpacing: "-0.01em" }}>
              {t("alertsTitle")}
            </h1>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
              <p style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)" }}>{t("alertsSubtitle")}</p>
              {/* Live indicator */}
              <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: "0.6875rem", color: "var(--gluc-in-range)" }}>
                <span style={{ width: 6, height: 6, borderRadius: 3, background: "var(--gluc-in-range)", display: "inline-block", animation: "pulse 2s infinite" }} />
                {locale === "pt" ? "Ao vivo" : "Live"}
              </div>
              {lastRefresh && (
                <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)" }}>
                  · {locale === "pt" ? "Atualizado" : "Updated"} {lastRefresh.toLocaleTimeString(locale === "pt" ? "pt-BR" : "en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
              )}
            </div>
          </div>
          <LangSwitcher />
        </div>

        {/* Alert Statistics */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 24 }}>
          <div className="gl-card" style={{ padding: 20 }}>
            <p className="gl-label" style={{ marginBottom: 8 }}>{t("alertsToday")}</p>
            <p className="gl-stat" style={{ color: todayCount > 0 ? "var(--gluc-high)" : "var(--gluc-in-range)" }}>
              {todayCount}
            </p>
          </div>
          <div className="gl-card" style={{ padding: 20 }}>
            <p className="gl-label" style={{ marginBottom: 8 }}>{t("alertsThisWeek")}</p>
            <p className="gl-stat" style={{ color: "var(--fg)" }}>{weekCount}</p>
          </div>
          <div className="gl-card" style={{ padding: 20 }}>
            <p className="gl-label" style={{ marginBottom: 8 }}>{t("lowAlerts")}</p>
            <p className="gl-stat" style={{ color: "var(--gluc-low)" }}>{typeCounts.low}</p>
          </div>
          <div className="gl-card" style={{ padding: 20 }}>
            <p className="gl-label" style={{ marginBottom: 8 }}>{t("highAlerts")}</p>
            <p className="gl-stat" style={{ color: "var(--gluc-high)" }}>{typeCounts.high}</p>
          </div>
          <div className="gl-card" style={{ padding: 20 }}>
            <p className="gl-label" style={{ marginBottom: 8 }}>{t("urgentAlerts")}</p>
            <p className="gl-stat" style={{ color: "var(--gluc-urgent-low)" }}>{typeCounts.urgent}</p>
          </div>
        </div>

        {/* Filter */}
        <div style={{ display: "flex", gap: 4, marginBottom: 24, background: "var(--surface)", padding: 4, borderRadius: "var(--radius-md)", border: "1px solid var(--border)", width: "fit-content" }}>
          {filterButtons.map((fb) => (
            <button
              key={fb.key}
              onClick={() => setFilter(fb.key)}
              className="gl-btn"
              style={{
                border: "none",
                padding: "6px 14px",
                fontSize: "0.8125rem",
                background: filter === fb.key ? "var(--primary)" : "transparent",
                color: filter === fb.key ? "white" : "var(--fg-muted)",
                fontWeight: filter === fb.key ? 600 : 400,
                borderRadius: "var(--radius-sm)",
              }}
            >
              {fb.label}
            </button>
          ))}
        </div>

        {/* Alert List */}
        {loading ? (
          <div style={{ textAlign: "center", padding: 64 }}>
            <div style={{ fontSize: "2rem", marginBottom: 12, animation: "pulse 2s infinite" }}>◌</div>
            <p className="gl-body">{t("loadingData")}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="gl-card" style={{ padding: 64, textAlign: "center" }}>
            <div style={{ fontSize: "3rem", marginBottom: 16, opacity: 0.4 }}>⟡</div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--fg)", marginBottom: 8 }}>{t("noAlerts")}</h2>
            <p className="gl-body">{t("noAlertsDesc")}</p>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {filtered.map((alert, i) => {
              const sev = severityColor(alert.severity);
              const icon = ALERT_ICONS[alert.type] || "⚠";
              return (
                <div
                  key={alert.id || i}
                  className="gl-card"
                  style={{
                    padding: "16px 20px",
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    transition: "all var(--dur-base) var(--ease-out)",
                    animation: newAlertIds.has(alert.id || `${alert.timestamp}-${alert.value}`)
                      ? "alertSlideIn 0.4s ease-out"
                      : "none",
                    borderLeft: newAlertIds.has(alert.id || `${alert.timestamp}-${alert.value}`)
                      ? `3px solid ${sev.fg}`
                      : "none",
                  }}
                >
                  {/* Type Icon */}
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: "var(--radius-md)",
                      background: sev.bg,
                      color: sev.fg,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.25rem",
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {icon}
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--fg)" }}>
                        {alert.type.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                      </span>
                      <span
                        className="gl-badge"
                        style={{ background: sev.bg, color: sev.fg }}
                      >
                        <span style={{ width: 5, height: 5, borderRadius: "50%", background: "currentColor", display: "inline-block" }} />
                        {t(alert.severity)}
                      </span>
                    </div>
                    <p style={{ fontSize: "0.8125rem", color: "var(--fg-muted)", margin: 0 }}>{alert.message}</p>
                  </div>

                  {/* Value */}
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <p style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: "1.25rem", color: glucoseColor(alert.value), fontVariantNumeric: "tabular-nums" }}>
                      {alert.value}
                      <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500, fontSize: "0.6875rem", color: "var(--fg-subtle)", marginLeft: 4 }}>MG/DL</span>
                    </p>
                    <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", fontFamily: "var(--font-mono)", marginTop: 2 }}>
                      {fmtTime(alert.timestamp)}
                    </p>
                  </div>
                </div>
              );
            })}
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
