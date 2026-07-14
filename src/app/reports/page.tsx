"use client";

import { useEffect, useState, useCallback } from "react";
import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { LangSwitcher } from "@/components/LangSwitcher";
import { API, glucoseColor, fmtUnits } from "@/lib/api";

type Period = "7" | "14" | "30" | "90";

interface PeriodStats {
  readings_count: number;
  average: number;
  min: number;
  max: number;
  std_dev?: number;
  cv?: number;
  time_in_range_pct: string;
  estimated_a1c?: string;
  gmi?: string;
}

interface DailyBucket {
  date: string;
  average: number;
  min: number;
  max: number;
  count: number;
  below_pct: number;
  in_range_pct: number;
  above_pct: number;
}

interface Pattern {
  type: string;
  description: string;
  confidence?: number;
  time_of_day?: string;
}

interface ImpactRankingItem {
  label: string;
  meal_type?: string | null;
  observations: number;
  avg_rise: number;
  avg_recovery_min: number | null;
}

// Real-world ICR observed in practice, grouped by meal type — informational
// only, never a dosing suggestion. Shape matches GET /insights/icr.
interface IcrGroup {
  meal_type: string;
  observations: number;
  avg_effective_icr: number;
  avg_rise: number | null;
  avg_delivered_units: number;
}

// Per-night overnight glucose summary (21:00-07:00). Shape matches
// GET /insights/overnight.
interface OvernightNight {
  date: string;
  insufficient: boolean;
  readings_count: number;
  avg_glucose: number | null;
  min: number | null;
  max: number | null;
  time_in_range_pct: number | null;
  lows_count: number;
  start_glucose: number | null;
  end_glucose: number | null;
  basal_units_total: number;
}

const KNOWN_MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];

const PERIOD_KEYS: Record<Period, string> = {
  "7": "last7days",
  "14": "last14days",
  "30": "last30days",
  "90": "last90days",
};

interface Reading {
  value: number;
  time: string;
  trend?: string;
}

export default function ReportsPage() {
  const { t, locale } = useI18n();
  const [period, setPeriod] = useState<Period>("14");
  const [stats, setStats] = useState<PeriodStats | null>(null);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [dailyBuckets, setDailyBuckets] = useState<DailyBucket[]>([]);
  const [patterns, setPatterns] = useState<Pattern[]>([]);
  const [impactRanking, setImpactRanking] = useState<ImpactRankingItem[]>([]);
  const [impactLoading, setImpactLoading] = useState(true);
  const [loading, setLoading] = useState(true);

  // Real ICR insights — resilient to a 404 (older backend) or network
  // failure: `hidden` stays true and the whole section renders nothing,
  // never a crash or an empty shell.
  const [icrGroups, setIcrGroups] = useState<IcrGroup[]>([]);
  const [icrLoading, setIcrLoading] = useState(true);
  const [icrHidden, setIcrHidden] = useState(false);

  // Overnight (14 nights) insights — same resilience contract as ICR above.
  const [overnightNights, setOvernightNights] = useState<OvernightNight[]>([]);
  const [overnightLoading, setOvernightLoading] = useState(true);
  const [overnightHidden, setOvernightHidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchImpactRanking() {
      setImpactLoading(true);
      try {
        const res = await fetch(`${API}/meals/impact-ranking`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setImpactRanking(data.ranking || []);
        }
      } catch {
        // silently handle
      } finally {
        if (!cancelled) setImpactLoading(false);
      }
    }
    fetchImpactRanking();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchIcrInsights() {
      setIcrLoading(true);
      try {
        const res = await fetch(`${API}/insights/icr`);
        if (!res.ok) {
          if (!cancelled) setIcrHidden(true);
          return;
        }
        const data = await res.json();
        if (!cancelled) setIcrGroups(Array.isArray(data.groups) ? data.groups : []);
      } catch {
        if (!cancelled) setIcrHidden(true);
      } finally {
        if (!cancelled) setIcrLoading(false);
      }
    }
    fetchIcrInsights();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchOvernightInsights() {
      setOvernightLoading(true);
      try {
        const res = await fetch(`${API}/insights/overnight`);
        if (!res.ok) {
          if (!cancelled) setOvernightHidden(true);
          return;
        }
        const data = await res.json();
        if (!cancelled) setOvernightNights(Array.isArray(data.nights) ? data.nights : []);
      } catch {
        if (!cancelled) setOvernightHidden(true);
      } finally {
        if (!cancelled) setOvernightLoading(false);
      }
    }
    fetchOvernightInsights();
    return () => { cancelled = true; };
  }, []);

  function mealTypeLabel(mealType: string): string {
    return KNOWN_MEAL_TYPES.includes(mealType) ? t(mealType) : t("mealTypeUnknown");
  }

  // "YYYY-MM-DD" -> "dd/MM", parsed from the string directly (not via
  // `new Date()`) so there's no local-timezone shift around midnight.
  function fmtNightDate(dateStr: string): string {
    const parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    const [, month, day] = parts;
    return `${day}/${month}`;
  }

  function driftArrow(start: number, end: number): string {
    const diff = end - start;
    if (diff > 0) return `↗ +${diff}`;
    if (diff < 0) return `↘ ${diff}`;
    return "→";
  }

  const fetchData = useCallback(async () => {
    setLoading(true);
    const endDate = new Date().toISOString();
    const startDate = new Date(Date.now() - Number(period) * 24 * 60 * 60 * 1000).toISOString();

    try {
      const [readingsRes, patternsRes] = await Promise.all([
        fetch(`${API}/readings?startDate=${startDate}&endDate=${endDate}&limit=1000`),
        fetch(`${API}/patterns`).catch(() => ({ ok: false, json: async () => ({}) })),
      ]);

      if (readingsRes.ok) {
        const readingsData = await readingsRes.json();
        // Compute stats from readings
        const readingsArray: Reading[] = (readingsData.readings || readingsData || []).map((r: any) => ({
          value: r.value,
          time: r.display_time || r.time || r.system_time,
          trend: r.trend,
        }));
        setReadings(readingsArray);
        if (readingsArray.length > 0) {
          const values = readingsArray.map((r) => r.value);
          const avg = values.reduce((a, b) => a + b, 0) / values.length;
          const min = Math.min(...values);
          const max = Math.max(...values);
          const variance = values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / values.length;
          const stdDev = Math.sqrt(variance);
          const inRange = values.filter((v) => v >= 70 && v <= 180).length;
          const tirPct = ((inRange / values.length) * 100).toFixed(1);
          const gmiVal = (3.31 + 0.02392 * avg).toFixed(1);

          setStats({
            readings_count: values.length,
            average: Math.round(avg),
            min,
            max,
            std_dev: Math.round(stdDev),
            cv: Math.round((stdDev / avg) * 100),
            time_in_range_pct: tirPct,
            estimated_a1c: gmiVal,
            gmi: gmiVal,
          });

          // Build daily buckets
          const bucketMap: Record<string, number[]> = {};
          for (const r of readingsArray) {
            const day = new Date(r.time).toISOString().slice(0, 10);
            if (!bucketMap[day]) bucketMap[day] = [];
            bucketMap[day].push(r.value);
          }

          const buckets: DailyBucket[] = Object.entries(bucketMap)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, vals]) => {
              const dayAvg = vals.reduce((a, b) => a + b, 0) / vals.length;
              const below = vals.filter((v) => v < 70).length;
              const above = vals.filter((v) => v > 180).length;
              const inR = vals.length - below - above;
              return {
                date,
                average: Math.round(dayAvg),
                min: Math.min(...vals),
                max: Math.max(...vals),
                count: vals.length,
                below_pct: (below / vals.length) * 100,
                in_range_pct: (inR / vals.length) * 100,
                above_pct: (above / vals.length) * 100,
              };
            });
          setDailyBuckets(buckets);
        } else {
          setStats(null);
          setDailyBuckets([]);
        }
      }

      if (patternsRes.ok) {
        const patternsData = await patternsRes.json();
        setPatterns(patternsData.patterns || patternsData || []);
      }
    } catch {
      // silently handle
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // SVG chart dimensions
  const chartW = 700;
  const chartH = 180;
  const chartPad = 40;

  function exportCsv(readingsToExport: Reading[]) {
    const rows = [["time", "value_mg_dl", "trend"], ...readingsToExport.map(r => [r.time, String(r.value), r.trend || ""])];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `glucoguard-readings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function renderDailyAverageChart() {
    if (dailyBuckets.length < 2) return null;

    const vals = dailyBuckets.map((b) => b.average);
    const min = Math.min(40, ...vals);
    const max = Math.max(220, ...vals);
    const range = max - min || 1;

    const bandTop = chartH - chartPad - ((180 - min) / range) * (chartH - chartPad * 2);
    const bandBot = chartH - chartPad - ((70 - min) / range) * (chartH - chartPad * 2);

    const pathD = vals
      .map((v, i) => {
        const x = chartPad + (i / (vals.length - 1)) * (chartW - chartPad * 2);
        const y = chartH - chartPad - ((v - min) / range) * (chartH - chartPad * 2);
        return (i === 0 ? "M" : "L") + `${x},${y}`;
      })
      .join(" ");

    return (
      <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{ width: "100%", height: "auto", display: "block" }}>
        {/* Target band */}
        <rect
          x={chartPad}
          y={Math.max(0, bandTop)}
          width={chartW - chartPad * 2}
          height={Math.max(0, bandBot - bandTop)}
          fill="var(--gluc-in-range-band)"
          rx={4}
        />

        {/* Grid lines */}
        {[70, 120, 180].map((val) => {
          const y = chartH - chartPad - ((val - min) / range) * (chartH - chartPad * 2);
          return (
            <g key={val}>
              <line x1={chartPad} y1={y} x2={chartW - chartPad} y2={y} stroke="var(--border-faint)" strokeWidth={1} strokeDasharray="4,4" />
              <text x={chartPad - 4} y={y + 4} textAnchor="end" fill="var(--fg-faint)" fontSize="10" fontFamily="var(--font-mono)">
                {val}
              </text>
            </g>
          );
        })}

        {/* Line */}
        <path d={pathD} fill="none" stroke="var(--teal-700)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />

        {/* Points */}
        {vals.map((v, i) => {
          const x = chartPad + (i / (vals.length - 1)) * (chartW - chartPad * 2);
          const y = chartH - chartPad - ((v - min) / range) * (chartH - chartPad * 2);
          return <circle key={i} cx={x} cy={y} r={3} fill={glucoseColor(v)} />;
        })}

        {/* Date labels */}
        {dailyBuckets.map((b, i) => {
          if (dailyBuckets.length > 14 && i % Math.ceil(dailyBuckets.length / 7) !== 0 && i !== dailyBuckets.length - 1) return null;
          const x = chartPad + (i / (dailyBuckets.length - 1)) * (chartW - chartPad * 2);
          return (
            <text key={i} x={x} y={chartH - 8} textAnchor="middle" fill="var(--fg-faint)" fontSize="9" fontFamily="var(--font-mono)">
              {b.date.slice(5)}
            </text>
          );
        })}
      </svg>
    );
  }

  function renderTimeInRangeChart() {
    if (dailyBuckets.length === 0) return null;

    const barW = Math.max(8, Math.min(24, (chartW - chartPad * 2) / dailyBuckets.length - 2));
    const totalW = dailyBuckets.length * (barW + 2) + chartPad * 2;

    return (
      <div style={{ overflowX: "auto" }}>
        <svg viewBox={`0 0 ${Math.max(chartW, totalW)} ${chartH}`} style={{ width: "100%", minWidth: totalW, height: "auto", display: "block" }}>
          {dailyBuckets.map((b, i) => {
            const x = chartPad + i * (barW + 2);
            const barH = chartH - chartPad * 2;
            const belowH = (b.below_pct / 100) * barH;
            const inRangeH = (b.in_range_pct / 100) * barH;
            const aboveH = (b.above_pct / 100) * barH;

            return (
              <g key={i}>
                {/* Below range (bottom) */}
                <rect x={x} y={chartPad + inRangeH + aboveH} width={barW} height={belowH} fill="var(--gluc-low)" rx={2} opacity={0.85} />
                {/* In range (middle) */}
                <rect x={x} y={chartPad + aboveH} width={barW} height={inRangeH} fill="var(--gluc-in-range)" rx={2} opacity={0.85} />
                {/* Above range (top) */}
                <rect x={x} y={chartPad} width={barW} height={aboveH} fill="var(--gluc-high)" rx={2} opacity={0.85} />
                {/* Date label */}
                {(dailyBuckets.length <= 14 || i % Math.ceil(dailyBuckets.length / 7) === 0 || i === dailyBuckets.length - 1) && (
                  <text x={x + barW / 2} y={chartH - 8} textAnchor="middle" fill="var(--fg-faint)" fontSize="9" fontFamily="var(--font-mono)">
                    {b.date.slice(5)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // Legend lives outside the SVG viewBox as normal HTML so it wraps naturally
  // on narrow screens instead of misaligning when the chart scales down.
  function renderTimeInRangeLegend() {
    const items: { key: string; color: string; label: string }[] = [
      { key: "above", color: "var(--gluc-high)", label: t("aboveRange") },
      { key: "in", color: "var(--gluc-in-range)", label: t("inRange") },
      { key: "below", color: "var(--gluc-low)", label: t("belowRange") },
    ];
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginBottom: 12 }}>
        {items.map((item) => (
          <div key={item.key} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.75rem", color: "var(--fg-subtle)" }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: item.color, display: "inline-block", flexShrink: 0 }} />
            {item.label}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="gl-page">
      <Sidebar />

      <main className="gl-main" style={{ maxWidth: 1100 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
          <div>
            <h1 style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: "1.75rem", color: "var(--fg)", letterSpacing: "-0.01em" }}>
              {t("reportsTitle")}
            </h1>
            <p style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)", marginTop: 4 }}>{t("reportsSubtitle")}</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <button className="gl-btn" onClick={() => exportCsv(readings)} disabled={readings.length === 0} style={{ display: "flex", alignItems: "center", gap: 6, opacity: readings.length === 0 ? 0.5 : 1, cursor: readings.length === 0 ? "not-allowed" : "pointer" }}>
              <span>↓</span> {t("exportReport")}
            </button>
            <LangSwitcher />
          </div>
        </div>

        {/* Period selector */}
        <div style={{ display: "flex", gap: 4, marginBottom: 24, background: "var(--surface)", padding: 4, borderRadius: "var(--radius-md)", border: "1px solid var(--border)", width: "fit-content" }}>
          {(["7", "14", "30", "90"] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className="gl-btn"
              style={{
                border: "none",
                padding: "6px 14px",
                fontSize: "0.8125rem",
                background: period === p ? "var(--primary)" : "transparent",
                color: period === p ? "white" : "var(--fg-muted)",
                fontWeight: period === p ? 600 : 400,
                borderRadius: "var(--radius-sm)",
              }}
            >
              {t(PERIOD_KEYS[p])}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 64 }}>
            <div style={{ fontSize: "2rem", marginBottom: 12, animation: "pulse 2s infinite" }}>◌</div>
            <p className="gl-body">{t("loadingData")}</p>
          </div>
        ) : !stats ? (
          <div style={{ textAlign: "center", padding: 64 }}>
            <div style={{ fontSize: "2rem", marginBottom: 12 }}>—</div>
            <p className="gl-body">{t("noDataForPeriod")}</p>
          </div>
        ) : (
          <>
            {/* Stats Grid */}
            <div style={{ marginBottom: 24 }}>
              <p className="gl-label" style={{ marginBottom: 12 }}>{t("glucoseStats").toUpperCase()}</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
                {[
                  { label: t("average"), value: `${stats.average}`, unit: "mg/dL" },
                  { label: t("minMax"), value: `${stats.min} / ${stats.max}`, unit: "mg/dL" },
                  { label: t("timeInRange"), value: stats.time_in_range_pct, unit: "%" },
                  { label: t("readings"), value: `${stats.readings_count}`, unit: "" },
                  ...(stats.std_dev !== undefined ? [{ label: t("stdDev"), value: `${stats.std_dev}`, unit: "mg/dL" }] : []),
                  ...(stats.cv !== undefined ? [{ label: t("cv"), value: `${stats.cv}`, unit: "%" }] : []),
                  ...(stats.estimated_a1c ? [{ label: t("estimatedA1c"), value: stats.estimated_a1c, unit: "%" }] : []),
                ].map((item) => (
                  <div key={item.label} className="gl-card" style={{ padding: 20 }}>
                    <p className="gl-label" style={{ marginBottom: 8 }}>{item.label}</p>
                    <p className="gl-stat" style={{ color: "var(--fg)" }}>
                      {item.value}
                      {item.unit && (
                        <span style={{ fontFamily: "var(--font-mono)", fontWeight: 500, fontSize: "0.6875rem", letterSpacing: "0.06em", color: "var(--fg-subtle)", marginLeft: 6 }}>
                          {item.unit.toUpperCase()}
                        </span>
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Daily Average Chart */}
            <div className="gl-card" style={{ padding: 20, marginBottom: 24 }}>
              <p className="gl-label" style={{ marginBottom: 16 }}>{t("dailyAverageGlucose").toUpperCase()}</p>
              {renderDailyAverageChart()}
            </div>

            {/* Time in Range Chart */}
            <div className="gl-card" style={{ padding: 20, marginBottom: 24 }}>
              <p className="gl-label" style={{ marginBottom: 16 }}>{t("timeInRangeBreakdown").toUpperCase()}</p>
              {renderTimeInRangeLegend()}
              {renderTimeInRangeChart()}
            </div>

            {/* Pattern Insights */}
            {patterns.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <p className="gl-label" style={{ marginBottom: 12 }}>{t("patternInsights").toUpperCase()}</p>
                <div style={{ display: "grid", gap: 12 }}>
                  {patterns.map((p, i) => (
                    <div key={i} className="gl-card" style={{ padding: 20, display: "flex", alignItems: "flex-start", gap: 16 }}>
                      <div style={{
                        width: 36, height: 36, borderRadius: "var(--radius-md)",
                        background: "var(--primary-tint)", display: "flex",
                        alignItems: "center", justifyContent: "center",
                        fontSize: "1rem", flexShrink: 0,
                      }}>
                        {p.type === "meal_spike" ? "🍽" : p.type === "exercise" ? "🏃" : p.type === "sleep" ? "🌙" : "📊"}
                      </div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--fg)", marginBottom: 4 }}>
                          {p.type.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                          {p.time_of_day && (
                            <span style={{ fontWeight: 400, color: "var(--fg-subtle)", marginLeft: 8 }}>
                              {p.time_of_day}
                            </span>
                          )}
                        </p>
                        <p className="gl-body" style={{ fontSize: "0.8125rem" }}>{p.description}</p>
                      </div>
                      {p.confidence !== undefined && (
                        <span className="gl-badge" style={{ background: "var(--primary-tint)", color: "var(--primary)", flexShrink: 0 }}>
                          {Math.round(p.confidence * 100)}%
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Villains & friends — food impact ranking */}
        <div style={{ marginBottom: 24 }}>
          <p className="gl-label" style={{ marginBottom: 12 }}>{t("impactVillainsFriends").toUpperCase()}</p>
          {impactLoading ? (
            <div className="gl-card" style={{ padding: 32, textAlign: "center" }}>
              <p className="gl-body">{t("impactAnalyzing")}</p>
            </div>
          ) : impactRanking.length === 0 ? (
            <div className="gl-card" style={{ padding: 32, textAlign: "center" }}>
              <p className="gl-body">{t("impactRankingEmpty")}</p>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
              {(() => {
                const sorted = [...impactRanking].sort((a, b) => b.avg_rise - a.avg_rise);
                const villains = sorted.slice(0, 5);
                const friends = [...sorted].reverse().slice(0, 5);
                return [
                  { key: "villains", title: t("impactVillains"), rows: villains, tone: "bad" as const },
                  { key: "friends", title: t("impactFriends"), rows: friends, tone: "good" as const },
                ].map((group) => (
                  <div key={group.key} className="gl-card" style={{ padding: 20 }}>
                    <p style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--fg)", marginBottom: 12 }}>
                      {group.title}
                    </p>
                    <div style={{ display: "grid", gap: 8 }}>
                      {group.rows.map((row, i) => (
                        <div
                          key={`${group.key}-${row.label}-${i}`}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            padding: "8px 10px",
                            borderRadius: "var(--radius-md)",
                            background: "var(--surface-sunken)",
                            fontSize: "0.8125rem",
                          }}
                        >
                          <span style={{ fontWeight: 600, color: "var(--fg)", textTransform: "capitalize" }}>
                            {row.label}
                          </span>
                          <span
                            className={`gl-impact-badge ${group.tone === "bad" ? "gl-impact-bad" : "gl-impact-good"}`}
                          >
                            +{row.avg_rise} mg/dL · {row.observations}{t("impactObservationsShort")}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}
        </div>

        {/* Real ICR per meal — informational only, never a dosing suggestion */}
        {!icrHidden && (
          <div style={{ marginBottom: 24 }}>
            <p className="gl-label" style={{ marginBottom: 12 }}>{t("reportsIcrTitle").toUpperCase()}</p>
            {icrLoading ? (
              <div className="gl-card" style={{ padding: 32, textAlign: "center" }}>
                <p className="gl-body">{t("loadingData")}</p>
              </div>
            ) : icrGroups.length === 0 ? (
              <div className="gl-card" style={{ padding: 32, textAlign: "center" }}>
                <p className="gl-body">{t("reportsIcrEmpty")}</p>
              </div>
            ) : (
              <div className="gl-card" style={{ padding: 0, overflow: "hidden" }}>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 480 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        <th className="gl-label" style={{ textAlign: "left", padding: "10px 16px" }}>{t("reportsIcrColMealType").toUpperCase()}</th>
                        <th className="gl-label" style={{ textAlign: "right", padding: "10px 16px" }}>{t("reportsIcrColIcr").toUpperCase()}</th>
                        <th className="gl-label" style={{ textAlign: "right", padding: "10px 16px" }}>{t("reportsIcrColRise").toUpperCase()}</th>
                        <th className="gl-label" style={{ textAlign: "right", padding: "10px 16px" }}>{t("reportsIcrColN").toUpperCase()}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {icrGroups.map((g) => (
                        <tr key={g.meal_type} style={{ borderBottom: "1px solid var(--border-faint)" }}>
                          <td style={{ padding: "10px 16px", fontWeight: 600, color: "var(--fg)" }}>
                            {mealTypeLabel(g.meal_type)}
                          </td>
                          <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--fg)" }}>
                            {fmtUnits(g.avg_effective_icr, locale)} {t("reportsIcrUnit")}
                          </td>
                          <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--fg-muted)" }}>
                            {g.avg_rise != null ? `+${g.avg_rise} mg/dL` : "—"}
                          </td>
                          <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--fg-subtle)" }}>
                            {g.observations}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p style={{ padding: "12px 16px", fontSize: "0.6875rem", color: "var(--fg-faint)", borderTop: "1px solid var(--border-faint)" }}>
                  {t("reportsIcrCaption")}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Overnight (14 nights) — informational only */}
        {!overnightHidden && (
          <div style={{ marginBottom: 24 }}>
            <p className="gl-label" style={{ marginBottom: 12 }}>{t("reportsOvernightTitle").toUpperCase()}</p>
            {overnightLoading ? (
              <div className="gl-card" style={{ padding: 32, textAlign: "center" }}>
                <p className="gl-body">{t("loadingData")}</p>
              </div>
            ) : overnightNights.length === 0 ? (
              <div className="gl-card" style={{ padding: 32, textAlign: "center" }}>
                <p className="gl-body">{t("reportsOvernightEmpty")}</p>
              </div>
            ) : (
              <div className="gl-card" style={{ padding: 0, overflow: "hidden" }}>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 480 }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border)" }}>
                        <th className="gl-label" style={{ textAlign: "left", padding: "10px 16px" }}>{t("reportsOvernightColDate").toUpperCase()}</th>
                        <th className="gl-label" style={{ textAlign: "right", padding: "10px 16px" }}>{t("reportsOvernightColAvg").toUpperCase()}</th>
                        <th className="gl-label" style={{ textAlign: "right", padding: "10px 16px" }}>{t("reportsOvernightColTir").toUpperCase()}</th>
                        <th className="gl-label" style={{ textAlign: "right", padding: "10px 16px" }}></th>
                        <th className="gl-label" style={{ textAlign: "right", padding: "10px 16px" }}>{t("reportsOvernightColDrift").toUpperCase()}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overnightNights.map((n) => (
                        <tr key={n.date} style={{ borderBottom: "1px solid var(--border-faint)" }}>
                          <td style={{ padding: "10px 16px", fontFamily: "var(--font-mono)", fontSize: "0.8125rem", color: "var(--fg-subtle)" }}>
                            {fmtNightDate(n.date)}
                          </td>
                          {n.insufficient ? (
                            <td colSpan={4} style={{ padding: "10px 16px", textAlign: "center", fontSize: "0.8125rem", color: "var(--fg-faint)", fontStyle: "italic" }}>
                              {t("reportsOvernightInsufficient")}
                            </td>
                          ) : (
                            <>
                              <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: glucoseColor(n.avg_glucose ?? 0) }}>
                                {n.avg_glucose}
                              </td>
                              <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--fg)" }}>
                                {n.time_in_range_pct}%
                              </td>
                              <td style={{ padding: "10px 16px", textAlign: "right" }}>
                                {n.lows_count > 0 && (
                                  <span
                                    className="gl-badge"
                                    style={{ background: "var(--gluc-low-tint)", color: "var(--gluc-low)" }}
                                  >
                                    {n.lows_count} {n.lows_count === 1 ? t("reportsOvernightLowSingular") : t("reportsOvernightLowPlural")}
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: "10px 16px", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--fg-muted)" }}>
                                {n.start_glucose != null && n.end_glucose != null ? driftArrow(n.start_glucose, n.end_glucose) : "—"}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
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
