import { type LatestReading } from "@/lib/api";

const TREND_KEYS: Record<string, string> = {
  doubleUp: "risingVeryFast", singleUp: "risingFast", fortyFiveUp: "rising",
  flat: "stable", fortyFiveDown: "falling", singleDown: "fallingFast", doubleDown: "fallingVeryFast",
};

const ZONE_KEYS: Record<string, string> = {
  urgent_low: "urgentLow", low: "low", in_range: "inRange", high: "high", very_high: "veryHigh",
};

interface HeroProps {
  reading: LatestReading;
  lastUpdated: string;
  t: (key: string) => string;
}

export function GlucoseHero({ reading, lastUpdated, t }: HeroProps) {
  const { value, trend, trend_arrow, level } = reading;

  return (
    <div className="gl-card" style={{ padding: 32, position: "relative", overflow: "hidden" }}>
      {/* Target band background accent */}
      <div
        style={{
          position: "absolute",
          top: 0, right: 0, bottom: 0,
          width: "40%",
          background: "linear-gradient(90deg, transparent, var(--gluc-in-range-tint))",
          opacity: 0.5,
          pointerEvents: "none",
        }}
      />

      <div style={{ position: "relative", zIndex: 1 }}>
        {/* Label */}
        <p className="gl-label" style={{ marginBottom: 16 }}>
          {t("currentGlucose")}
        </p>

        {/* Number + trend */}
        <div style={{ display: "flex", alignItems: "flex-end", gap: 20 }}>
          <span className="gl-hero-number" style={{ color: `var(--gluc-${level === "in_range" ? "in-range" : level})` }}>
            {value}
          </span>
          <div style={{ marginBottom: 8 }}>
            {/* Unit */}
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontWeight: 500,
                fontSize: "1rem",
                color: "var(--fg-subtle)",
                letterSpacing: "0.04em",
              }}
            >
              MG/DL
            </span>
            {/* Trend */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
              <span style={{ fontSize: "1.5rem", color: `var(--gluc-${level === "in_range" ? "in-range" : level})` }}>
                {trend_arrow}
              </span>
              <span
                className="gl-badge"
                style={{
                  background: level === "in_range"
                    ? "var(--gluc-in-range-tint)"
                    : "var(--gluc-low-tint)",
                  color: level === "in_range"
                    ? "var(--gluc-in-range)"
                    : `var(--gluc-${level === "in_range" ? "in-range" : level})`,
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: 3, background: "currentColor", display: "inline-block" }} />
                {t(TREND_KEYS[trend] || "stable")}
              </span>
            </div>
          </div>
        </div>

        {/* Zone badge */}
        <div style={{ marginTop: 20 }}>
          <span
            className="gl-badge"
            style={{
              background: level === "in_range"
                ? "var(--gluc-in-range-tint)"
                : `var(--gluc-${level === "in_range" ? "in-range" : level}-tint)`,
              color: level === "in_range"
                ? "var(--gluc-in-range)"
                : `var(--gluc-${level === "in_range" ? "in-range" : level})`,
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: 3, background: "currentColor", display: "inline-block" }} />
            {t(ZONE_KEYS[level] || "inRange")}
          </span>
        </div>

        {/* Timestamp */}
        <p style={{ marginTop: 16, fontSize: "0.75rem", color: "var(--fg-subtle)" }}>
          {lastUpdated}
        </p>
      </div>
    </div>
  );
}
