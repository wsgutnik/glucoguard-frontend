"use client";

import { useEffect, useState, useMemo } from "react";
import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { LangSwitcher } from "@/components/LangSwitcher";
import { API, glucoseColor, fmtTime, toUtcIso } from "@/lib/api";

type AlertFilter = "all" | "low" | "high" | "urgent";

interface GlucoseAlert {
  id?: string;
  type: string; // "low", "high", "urgent_low", "urgent_high", "rapid_drop", "rapid_rise"
  value: number;
  message: string;
  timestamp: string;
  severity: "critical" | "warning" | "info";
}

interface Snooze {
  alert_type: string | null;
  until_ts: string;
}

const ALERT_ICONS: Record<string, string> = {
  low: "↓",
  urgent_low: "⇓",
  high: "↑",
  urgent_high: "⇑",
  rapid_drop: "⤵",
  rapid_rise: "⤴",
};

const SNOOZE_OPTIONS = [30, 60, 120, 480];
const SNOOZE_LABEL_KEYS: Record<number, string> = {
  30: "snooze30m",
  60: "snooze1h",
  120: "snooze2h",
  480: "snooze8h",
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

function alertKey(a: GlucoseAlert): string {
  return a.id || `${a.timestamp}-${a.value}`;
}

function DurationMenu({ onPick, align = "right" }: { onPick: (minutes: number) => void; align?: "left" | "right" }) {
  const { t } = useI18n();
  return (
    <div
      className="gl-card"
      style={{
        position: "absolute",
        top: "calc(100% + 4px)",
        ...(align === "left" ? { left: 0 } : { right: 0 }),
        maxWidth: "calc(100vw - 32px)",
        zIndex: 10,
        padding: 6,
        display: "flex",
        flexWrap: "wrap",
        gap: 4,
        boxShadow: "var(--shadow-md, var(--shadow-sm))",
      }}
    >
      {SNOOZE_OPTIONS.map((m) => (
        <button
          key={m}
          type="button"
          className="gl-btn gl-btn-compact"
          onClick={(e) => {
            e.stopPropagation();
            onPick(m);
          }}
        >
          {t(SNOOZE_LABEL_KEYS[m])}
        </button>
      ))}
    </div>
  );
}

export default function AlertsPage() {
  const { t } = useI18n();
  const locale = typeof window !== "undefined" ? (localStorage.getItem("gl-lang") || "pt") : "pt";
  const [alerts, setAlerts] = useState<GlucoseAlert[]>([]);
  const [filter, setFilter] = useState<AlertFilter>("all");
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [newAlertIds, setNewAlertIds] = useState<Set<string>>(new Set());
  const [snoozes, setSnoozes] = useState<Snooze[]>([]);
  const [openMenu, setOpenMenu] = useState<string | null>(null);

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
          setSnoozes(data.snoozes || []);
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

  async function snooze(alertType: string | null, minutes: number) {
    setOpenMenu(null);
    try {
      const r = await fetch(`${API}/alerts/snooze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alert_type: alertType, minutes }),
      });
      if (r.ok) setSnoozes((await r.json()).snoozes || []);
    } catch {
      // silently handle
    }
  }

  async function cancelSnooze(alertType: string | null) {
    try {
      const r = await fetch(`${API}/alerts/snooze`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alert_type: alertType }),
      });
      if (r.ok) setSnoozes((await r.json()).snoozes || []);
    } catch {
      // silently handle
    }
  }

  function typeLabel(type: string | null): string {
    if (!type) return t("snoozeAllType");
    return type.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  }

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
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className="gl-btn"
                onClick={() => setOpenMenu(openMenu === "header" ? null : "header")}
              >
                🔕 {t("snoozeAll")}
              </button>
              {openMenu === "header" && (
                <DurationMenu onPick={(m) => snooze(null, m)} />
              )}
            </div>
            <LangSwitcher />
          </div>
        </div>

        {/* Active snoozes */}
        {snoozes.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 24 }}>
            {snoozes.map((s) => (
              <span
                key={s.alert_type ?? "all"}
                className="gl-badge"
                style={{ background: "var(--surface-sunken)", color: "var(--fg-muted)", gap: 8 }}
              >
                🔕 {typeLabel(s.alert_type)} {locale === "pt" ? "até" : "until"} {fmtTime(toUtcIso(s.until_ts))}
                <button
                  type="button"
                  onClick={() => cancelSnooze(s.alert_type)}
                  aria-label={t("cancelSnooze")}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontSize: "0.75rem", padding: 0, lineHeight: 1 }}
                >
                  ✕
                </button>
              </span>
            ))}
            <span style={{ fontSize: "0.6875rem", color: "var(--fg-faint)" }}>{t("snoozeNote")}</span>
          </div>
        )}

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

                  {/* Snooze */}
                  {alert.type !== "urgent_low" && (
                    <div style={{ position: "relative", flexShrink: 0 }}>
                      <button
                        type="button"
                        className="gl-btn gl-btn-compact"
                        aria-label={t("snoozeTooltip")}
                        title={t("snoozeTooltip")}
                        onClick={() => setOpenMenu(openMenu === alertKey(alert) ? null : alertKey(alert))}
                        style={{ minWidth: 40, minHeight: 40 }}
                      >
                        🔕
                      </button>
                      {openMenu === alertKey(alert) && (
                        // Right-aligned: this button sits at the far right edge of the
                        // row, so the menu must grow leftward to stay on-screen on
                        // narrow phones instead of overflowing past the viewport edge.
                        <DurationMenu onPick={(m) => snooze(alert.type.toUpperCase(), m)} />
                      )}
                    </div>
                  )}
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
