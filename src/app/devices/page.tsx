"use client";

import { useEffect, useState, useCallback } from "react";
import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { LangSwitcher } from "@/components/LangSwitcher";
import { API } from "@/lib/api";

interface AuthStatus {
  connected: boolean;
  device_name?: string;
  expires_at?: string;
  last_refresh?: string;
  poller_running?: boolean;
  last_sync?: string;
  sync_history?: SyncEntry[];
}

interface SyncEntry {
  timestamp: string;
  readings_count: number;
  status: "success" | "error";
  error?: string;
}

export default function DevicesPage() {
  const { t } = useI18n();
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/auth/status`);
      if (res.ok) {
        const data = await res.json();
        setAuth(data);
      }
    } catch {
      // silently handle
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  async function handleSync() {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetch(`${API}/sync`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setSyncMessage({ type: "success", text: `${t("syncSuccess")} — ${data.readings_count || 0} ${t("readings").toLowerCase()}` });
        // Refresh status
        fetchStatus();
      } else {
        setSyncMessage({ type: "error", text: t("syncFailed") });
      }
    } catch {
      setSyncMessage({ type: "error", text: t("syncFailed") });
    } finally {
      setSyncing(false);
    }
  }

  function isTokenExpired(expiresAt?: string): boolean {
    if (!expiresAt) return true;
    return new Date(expiresAt) < new Date();
  }

  function formatDateTime(iso?: string): string {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/Los_Angeles",
      });
    } catch {
      return iso;
    }
  }

  function timeAgo(iso?: string): string {
    if (!iso) return t("neverSynced");
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }

  return (
    <div className="gl-page">
      <Sidebar />

      <main className="gl-main" style={{ maxWidth: 1100 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
          <div>
            <h1 style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: "1.75rem", color: "var(--fg)", letterSpacing: "-0.01em" }}>
              {t("devicesTitle")}
            </h1>
            <p style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)", marginTop: 4 }}>{t("devicesSubtitle")}</p>
          </div>
          <LangSwitcher />
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 64 }}>
            <div style={{ fontSize: "2rem", marginBottom: 12, animation: "pulse 2s infinite" }}>◌</div>
            <p className="gl-body">{t("loadingData")}</p>
          </div>
        ) : (
          <>
            {/* Connection Status + Device */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 24 }}>
              {/* Connection Status Card */}
              <div className="gl-card" style={{ padding: 24 }}>
                <p className="gl-label" style={{ marginBottom: 16 }}>{t("connectionStatus").toUpperCase()}</p>
                <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: "var(--radius-lg)",
                      background: auth?.connected ? "var(--gluc-in-range-tint)" : "var(--gluc-low-tint)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.5rem",
                    }}
                  >
                    {auth?.connected ? "◎" : "○"}
                  </div>
                  <div>
                    <p style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--fg)" }}>
                      {auth?.device_name || "Dexcom G7"}
                    </p>
                    <span
                      className="gl-badge"
                      style={{
                        background: auth?.connected ? "var(--gluc-in-range-tint)" : "var(--gluc-low-tint)",
                        color: auth?.connected ? "var(--gluc-in-range)" : "var(--gluc-low)",
                        marginTop: 4,
                      }}
                    >
                      <span style={{ width: 6, height: 6, borderRadius: 3, background: "currentColor", display: "inline-block" }} />
                      {auth?.connected ? t("connected") : t("disconnected")}
                    </span>
                  </div>
                </div>

                {!auth?.connected && (
                  <a
                    href={`${API}/auth/start`}
                    className="gl-btn gl-btn-primary"
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
                  >
                    {t("reconnect")} Dexcom
                  </a>
                )}
              </div>

              {/* Token Info Card */}
              <div className="gl-card" style={{ padding: 24 }}>
                <p className="gl-label" style={{ marginBottom: 16 }}>{t("tokenInfo").toUpperCase()}</p>
                <div style={{ display: "grid", gap: 16 }}>
                  <div>
                    <p style={{ fontSize: "0.75rem", color: "var(--fg-subtle)", marginBottom: 4 }}>{t("expiresAt")}</p>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <p style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--fg)", fontFamily: "var(--font-mono)" }}>
                        {formatDateTime(auth?.expires_at)}
                      </p>
                      {auth?.expires_at && (
                        <span
                          className="gl-badge"
                          style={{
                            background: isTokenExpired(auth.expires_at) ? "var(--gluc-low-tint)" : "var(--gluc-in-range-tint)",
                            color: isTokenExpired(auth.expires_at) ? "var(--gluc-low)" : "var(--gluc-in-range)",
                          }}
                        >
                          {isTokenExpired(auth.expires_at) ? t("tokenExpired") : t("tokenValid")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <p style={{ fontSize: "0.75rem", color: "var(--fg-subtle)", marginBottom: 4 }}>{t("lastRefresh")}</p>
                    <p style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--fg)", fontFamily: "var(--font-mono)" }}>
                      {formatDateTime(auth?.last_refresh)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Poller Status */}
            <div className="gl-card" style={{ padding: 24, marginBottom: 24 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <p className="gl-label" style={{ marginBottom: 16 }}>{t("pollerStatus").toUpperCase()}</p>
                  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <span
                      className="gl-badge"
                      style={{
                        background: auth?.poller_running ? "var(--gluc-in-range-tint)" : "var(--gluc-high-tint)",
                        color: auth?.poller_running ? "var(--gluc-in-range)" : "var(--gluc-high)",
                      }}
                    >
                      <span style={{ width: 6, height: 6, borderRadius: 3, background: "currentColor", display: "inline-block" }} />
                      {auth?.poller_running ? t("running") : t("stopped")}
                    </span>
                    <span style={{ fontSize: "0.8125rem", color: "var(--fg-muted)" }}>
                      {t("lastSync")}: <span style={{ fontWeight: 500, fontFamily: "var(--font-mono)" }}>{timeAgo(auth?.last_sync)}</span>
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="gl-btn gl-btn-primary"
                    onClick={handleSync}
                    disabled={syncing}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      opacity: syncing ? 0.7 : 1,
                      cursor: syncing ? "not-allowed" : "pointer",
                    }}
                  >
                    <span style={{ display: "inline-block", animation: syncing ? "spin 1s linear infinite" : "none" }}>↻</span>
                    {syncing ? t("syncing") : t("manualSync")}
                  </button>
                </div>
              </div>

              {/* Sync message */}
              {syncMessage && (
                <div
                  style={{
                    marginTop: 16,
                    padding: "10px 16px",
                    borderRadius: "var(--radius-md)",
                    background: syncMessage.type === "success" ? "var(--gluc-in-range-tint)" : "var(--gluc-low-tint)",
                    color: syncMessage.type === "success" ? "var(--gluc-in-range)" : "var(--gluc-low)",
                    fontSize: "0.8125rem",
                    fontWeight: 500,
                  }}
                >
                  {syncMessage.text}
                </div>
              )}
            </div>

            {/* Sync History */}
            <div className="gl-card" style={{ padding: 24 }}>
              <p className="gl-label" style={{ marginBottom: 16 }}>{t("syncHistory").toUpperCase()}</p>
              {(!auth?.sync_history || auth.sync_history.length === 0) ? (
                <div style={{ textAlign: "center", padding: 32, opacity: 0.6 }}>
                  <p className="gl-body">{t("noSyncHistory")}</p>
                </div>
              ) : (
                <div className="gl-table-scroll" style={{ maxHeight: 400, overflowY: "auto" }}>
                  <table style={{ width: "100%", minWidth: 420, borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        <th className="gl-label" style={{ textAlign: "left", padding: "8px 12px" }}>{t("syncTime").toUpperCase()}</th>
                        <th className="gl-label" style={{ textAlign: "right", padding: "8px 12px" }}>{t("readingsCount").toUpperCase()}</th>
                        <th className="gl-label" style={{ textAlign: "center", padding: "8px 12px" }}>{t("tableStatus").toUpperCase()}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auth.sync_history.map((entry, i) => (
                        <tr
                          key={i}
                          style={{ borderBottom: "1px solid var(--border-faint)" }}
                        >
                          <td style={{ padding: "10px 12px", fontSize: "0.8125rem", color: "var(--fg-subtle)", fontFamily: "var(--font-mono)" }}>
                            {formatDateTime(entry.timestamp)}
                          </td>
                          <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums", color: "var(--fg)" }}>
                            {entry.readings_count}
                          </td>
                          <td style={{ padding: "10px 12px", textAlign: "center" }}>
                            <span
                              className="gl-badge"
                              style={{
                                background: entry.status === "success" ? "var(--gluc-in-range-tint)" : "var(--gluc-low-tint)",
                                color: entry.status === "success" ? "var(--gluc-in-range)" : "var(--gluc-low)",
                              }}
                            >
                              <span style={{ width: 5, height: 5, borderRadius: "50%", background: "currentColor", display: "inline-block" }} />
                              {entry.status === "success" ? "OK" : "Error"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {/* Footer */}
        <p style={{ textAlign: "center", fontSize: "0.6875rem", color: "var(--fg-faint)", marginTop: 40 }}>
          Glicemia · {t("footerText")} · {new Date().getFullYear()}
        </p>
      </main>

      {/* Keyframe for spinner */}
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
      `}</style>
    </div>
  );
}
