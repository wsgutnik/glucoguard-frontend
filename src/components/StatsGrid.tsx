import { type Stats } from "@/lib/api";

interface StatsGridProps {
  stats: Stats;
  t: (key: string) => string;
}

export function StatsGrid({ stats, t }: StatsGridProps) {
  const items = [
    { label: t("average"), value: `${stats.average}`, unit: "mg/dL" },
    { label: t("minMax"), value: `${stats.min} / ${stats.max}`, unit: "mg/dL" },
    { label: t("timeInRange"), value: stats.time_in_range_pct, unit: "%" },
    { label: t("readings"), value: `${stats.readings_count}`, unit: "" },
    ...(stats.gmi ? [{ label: t("gmi"), value: `${stats.gmi}`, unit: "%" }] : []),
    ...(stats.estimated_a1c ? [{ label: t("estimatedA1c"), value: `${stats.estimated_a1c}`, unit: "%" }] : []),
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
        gap: 12,
      }}
    >
      {items.map((item) => (
        <div key={item.label} className="gl-card" style={{ padding: 20 }}>
          <p className="gl-label" style={{ marginBottom: 8 }}>
            {item.label}
          </p>
          <p className="gl-stat" style={{ color: "var(--fg)" }}>
            {item.value}
            {item.unit && (
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontWeight: 500,
                  fontSize: "0.6875rem",
                  letterSpacing: "0.06em",
                  color: "var(--fg-subtle)",
                  marginLeft: 6,
                }}
              >
                {item.unit.toUpperCase()}
              </span>
            )}
          </p>
        </div>
      ))}
    </div>
  );
}
