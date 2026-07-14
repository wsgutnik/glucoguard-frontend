"use client";

import { useEffect, useState } from "react";

interface ConnectionStatus {
  connected: boolean;
  expires_at?: string;
  last_sync?: string;
}

export function DexcomConnection() {
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStatus() {
      try {
        const base = process.env.NEXT_PUBLIC_API_URL || "";
        const res = await fetch(`${base}/api/glucacon/dashboard`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setStatus(data.connection);
        }
      } catch {
        // offline
      }
      setLoading(false);
    }
    fetchStatus();
  }, []);

  if (loading) {
    return (
      <section className="gl-section">
        <div className="gl-connection-card gl-connection-loading">
          <span className="gl-connection-spinner" />
          <span>Checking Dexcom...</span>
        </div>
      </section>
    );
  }

  return (
    <section className="gl-section">
      <div className={`gl-connection-card ${status?.connected ? "gl-connection-ok" : "gl-connection-off"}`}>
        <div className="gl-connection-dot-row">
          <span
            className="gl-connection-dot"
            style={{
              background: status?.connected ? "var(--gluc-in-range)" : "var(--gluc-low)",
            }}
          />
          <span className="gl-connection-status">
            {status?.connected ? "Dexcom G7 Connected" : "Dexcom Disconnected"}
          </span>
        </div>
        {status?.connected && (
          <div className="gl-connection-meta">
            <span className="gl-connection-meta-item">
              Sensor active
              <span className="gl-connection-badge gl-connection-badge-green">●</span>
            </span>
          </div>
        )}
        {!status?.connected && (
          <a href="/devices" className="gl-btn gl-btn-compact" style={{ marginTop: 8 }}>
            Reconnect →
          </a>
        )}
      </div>
    </section>
  );
}
