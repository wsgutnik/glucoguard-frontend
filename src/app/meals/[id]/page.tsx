"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import FoodDigestionTimeline from "@/components/FoodDigestionTimeline";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { LangSwitcher } from "@/components/LangSwitcher";
import { API, fmtTime, fmtUnits, glucoseColor, type Bolus } from "@/lib/api";

/** Sum of delivered_units across a bolus list, ignoring rows with no
 * delivered amount recorded (requested-only rows don't count toward a
 * real-world ICR — only insulin that actually went in). */
function totalDeliveredUnits(boluses: Bolus[]): number {
  return boluses.reduce((sum, b) => sum + (b.delivered_units ?? 0), 0);
}

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface MealFood {
  name?: string;
  portion?: string;
  carbs_g?: number;
  // Text-only (Claude-parsed description) foods carry estimated_carbs_g
  // instead of carbs_g — same shape imessageInbound.js produces.
  estimated_carbs_g?: number;
  fiber_g?: number;
  gi_estimate?: string;
}

function foodCarbsG(food: MealFood): number {
  return Number(food.carbs_g ?? food.estimated_carbs_g ?? 0);
}

interface MealInfo {
  id: string | number;
  meal_type: string;
  description?: string;
  estimated_carbs?: number | null;
  food_analysis?: string;
  photo_url?: string;
  photo_path?: string;
  photo_analysis_parsed?: {
    foods?: MealFood[];
    total_carbs?: number;
    total_fiber?: number;
    net_carbs?: number;
    confidence?: string;
    notes?: string;
  } | null;
  timestamp: string;
  meal_time?: string;
  created_at?: string;
  notes?: string;
}

interface Impact {
  baseline_mg: number;
  peak_mg: number;
  rise_mg: number;
  peak_time_minutes: number;
  recovery_time_minutes: number | null;
  auc_above_baseline: number;
}

interface GlucosePoint {
  time: string;
  value: number;
  trend?: string;
}

interface SimilarMeal {
  id: string | number;
  description?: string;
  meal_type: string;
  timestamp: string;
  impact?: {
    rise_mg: number;
    peak_time_minutes: number;
    peak_mg: number;
  };
}

interface MealImpactResponse {
  meal: MealInfo | null;
  impact: Impact | null;
  glucose_curve: GlucosePoint[];
  similar_meals: SimilarMeal[];
  pending?: boolean;
  available_in_minutes?: number;
  ready_in_minutes?: number;
  elapsed_minutes?: number;
  elapsed_pct?: number;
  baseline_mg?: number | null;
  glucose_since_meal?: GlucosePoint[];
  status?: string;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const MEAL_ICONS: Record<string, string> = {
  breakfast: "☀",
  lunch: "◐",
  dinner: "☽",
  snack: "◇",
};

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function mealPhotoSrc(meal: MealInfo): string | null {
  const src = meal.photo_url || meal.photo_path;
  if (!src) return null;
  if (src.startsWith("http") || src.startsWith("data:") || src.startsWith("/api/")) return src;
  return `/api/glucacon/photos/${encodeURIComponent(src.split("/").pop() || src)}`;
}

function mealTimestamp(meal: MealInfo): string {
  return meal.timestamp || meal.meal_time || meal.created_at || "";
}

function mealDescription(meal: MealInfo): string {
  if (meal.description) return meal.description;
  if (meal.notes) return meal.notes;
  if (meal.photo_analysis_parsed?.notes) return meal.photo_analysis_parsed.notes;
  const foods = meal.photo_analysis_parsed?.foods
    ?.map((f) => f.name)
    .filter(Boolean)
    .slice(0, 4)
    .join(", ");
  return foods || meal.food_analysis || "Meal logged";
}

function riseColor(rise: number): string {
  if (rise <= 30) return "var(--gluc-in-range)";
  if (rise <= 60) return "var(--gluc-high)";
  return "var(--gluc-very-high)";
}

/* ------------------------------------------------------------------ */
/*  Glucose Curve SVG Chart                                            */
/* ------------------------------------------------------------------ */

function GlucoseCurveChart({
  curve,
  impact,
  mealTime,
  t,
}: {
  curve: GlucosePoint[];
  impact: Impact;
  mealTime: string;
  t: (key: string) => string;
}) {
  if (curve.length < 2) return null;

  const W = 700;
  const H = 320;
  const PAD_L = 52;
  const PAD_R = 20;
  const PAD_T = 24;
  const PAD_B = 44;
  const CHART_W = W - PAD_L - PAD_R;
  const CHART_H = H - PAD_T - PAD_B;

  const mealEpoch = new Date(mealTime).getTime();
  const points = curve.map((p) => ({
    ...p,
    minutesFromMeal: (new Date(p.time).getTime() - mealEpoch) / 60000,
  }));

  // Axes ranges
  const minMin = Math.min(...points.map((p) => p.minutesFromMeal), -30);
  const maxMin = Math.max(...points.map((p) => p.minutesFromMeal), 240);
  const vals = points.map((p) => p.value);
  const minVal = Math.min(Math.min(...vals) - 10, 60);
  const maxVal = Math.max(Math.max(...vals) + 10, 200);

  const xScale = (min: number) => PAD_L + ((min - minMin) / (maxMin - minMin)) * CHART_W;
  const yScale = (val: number) => PAD_T + ((maxVal - val) / (maxVal - minVal)) * CHART_H;

  // Build path
  const pathD = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xScale(p.minutesFromMeal).toFixed(1)},${yScale(p.value).toFixed(1)}`)
    .join(" ");

  // Gradient fill area
  const areaD =
    pathD +
    ` L${xScale(points[points.length - 1].minutesFromMeal).toFixed(1)},${yScale(minVal).toFixed(1)}` +
    ` L${xScale(points[0].minutesFromMeal).toFixed(1)},${yScale(minVal).toFixed(1)} Z`;

  // Peak point
  const peakPoint = points.reduce((best, p) => (p.value > best.value ? p : best), points[0]);

  // Recovery point: first point after peak that crosses back to baseline
  const peakIdx = points.indexOf(peakPoint);
  const recoveryPoint = impact.recovery_time_minutes
    ? points.find(
        (p, i) => i > peakIdx && p.value <= impact.baseline_mg
      )
    : null;

  // Target band 70-180
  const bandTop = yScale(180);
  const bandBot = yScale(70);

  // Meal time vertical line
  const mealX = xScale(0);

  // Baseline horizontal line
  const baselineY = yScale(impact.baseline_mg);

  // X axis ticks
  const xTicks = [-30, 0, 30, 60, 90, 120, 150, 180, 210, 240].filter(
    (m) => m >= minMin && m <= maxMin
  );

  // Y axis ticks
  const yStep = maxVal - minVal > 120 ? 40 : 20;
  const yTicks: number[] = [];
  for (let v = Math.ceil(minVal / yStep) * yStep; v <= maxVal; v += yStep) {
    yTicks.push(v);
  }

  return (
    <div className="gl-card" style={{ padding: 24 }}>
      <p className="gl-label" style={{ marginBottom: 16 }}>
        {t("impactGlucoseCurve")}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        <defs>
          <linearGradient id="curveGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--teal-500)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--teal-500)" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        {/* Target range band */}
        <rect
          x={PAD_L}
          y={bandTop}
          width={CHART_W}
          height={bandBot - bandTop}
          fill="var(--gluc-in-range-band)"
          rx={4}
        />
        <text
          x={PAD_L + 6}
          y={bandTop + 14}
          fill="var(--gluc-in-range)"
          fontSize="9"
          fontFamily="var(--font-mono)"
          opacity={0.7}
        >
          {t("impactTargetRange")}
        </text>

        {/* Y axis gridlines */}
        {yTicks.map((v) => (
          <g key={`y-${v}`}>
            <line
              x1={PAD_L}
              y1={yScale(v)}
              x2={PAD_L + CHART_W}
              y2={yScale(v)}
              stroke="var(--border-faint)"
              strokeWidth={1}
              strokeDasharray={v === 70 || v === 180 ? "none" : "4,3"}
            />
            <text
              x={PAD_L - 8}
              y={yScale(v) + 4}
              textAnchor="end"
              fill="var(--fg-faint)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {v}
            </text>
          </g>
        ))}

        {/* X axis ticks */}
        {xTicks.map((m) => (
          <g key={`x-${m}`}>
            <line
              x1={xScale(m)}
              y1={PAD_T + CHART_H}
              x2={xScale(m)}
              y2={PAD_T + CHART_H + 6}
              stroke="var(--border)"
              strokeWidth={1}
            />
            <text
              x={xScale(m)}
              y={PAD_T + CHART_H + 20}
              textAnchor="middle"
              fill="var(--fg-faint)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {m === 0 ? t("impactMealLabel") : `${m > 0 ? "+" : ""}${m}m`}
            </text>
          </g>
        ))}

        {/* X axis label */}
        <text
          x={W / 2}
          y={H - 4}
          textAnchor="middle"
          fill="var(--fg-faint)"
          fontSize="10"
          fontFamily="var(--font-mono)"
        >
          {t("impactTimeAxis")}
        </text>

        {/* Baseline horizontal line */}
        <line
          x1={PAD_L}
          y1={baselineY}
          x2={PAD_L + CHART_W}
          y2={baselineY}
          stroke="var(--fg-faint)"
          strokeWidth={1}
          strokeDasharray="6,4"
          opacity={0.6}
        />
        <text
          x={PAD_L + CHART_W + 2}
          y={baselineY + 3}
          fill="var(--fg-faint)"
          fontSize="9"
          fontFamily="var(--font-mono)"
        >
          {impact.baseline_mg}
        </text>

        {/* Meal time vertical line */}
        <line
          x1={mealX}
          y1={PAD_T}
          x2={mealX}
          y2={PAD_T + CHART_H}
          stroke="var(--primary)"
          strokeWidth={2}
          strokeDasharray="4,3"
          opacity={0.7}
        />

        {/* Area fill under curve */}
        <path d={areaD} fill="url(#curveGrad)" />

        {/* Glucose curve line */}
        <path
          d={pathD}
          fill="none"
          stroke="var(--teal-700)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Data points */}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={xScale(p.minutesFromMeal)}
            cy={yScale(p.value)}
            r={2.5}
            fill={glucoseColor(p.value)}
            stroke="var(--surface)"
            strokeWidth={1}
          />
        ))}

        {/* Peak marker */}
        <circle
          cx={xScale(peakPoint.minutesFromMeal)}
          cy={yScale(peakPoint.value)}
          r={6}
          fill={glucoseColor(peakPoint.value)}
          stroke="var(--surface)"
          strokeWidth={2}
        />
        <circle
          cx={xScale(peakPoint.minutesFromMeal)}
          cy={yScale(peakPoint.value)}
          r={10}
          fill={glucoseColor(peakPoint.value)}
          opacity={0.15}
        />
        <text
          x={xScale(peakPoint.minutesFromMeal)}
          y={yScale(peakPoint.value) - 14}
          textAnchor="middle"
          fill={glucoseColor(peakPoint.value)}
          fontSize="11"
          fontWeight="700"
          fontFamily="var(--font-sans)"
        >
          {peakPoint.value} mg/dL
        </text>

        {/* Recovery marker */}
        {recoveryPoint && (
          <>
            <circle
              cx={xScale(recoveryPoint.minutesFromMeal)}
              cy={yScale(recoveryPoint.value)}
              r={5}
              fill="var(--gluc-in-range)"
              stroke="var(--surface)"
              strokeWidth={2}
            />
            <text
              x={xScale(recoveryPoint.minutesFromMeal)}
              y={yScale(recoveryPoint.value) - 12}
              textAnchor="middle"
              fill="var(--gluc-in-range)"
              fontSize="9"
              fontFamily="var(--font-mono)"
            >
              {t("impactRecovery")}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Bolus context strip (Tandem Mobi) — informational only             */
/* ------------------------------------------------------------------ */

function BolusStrip({
  boluses,
  carbsG,
  locale,
  t,
}: {
  boluses: Bolus[];
  // Meal's estimated/logged carbs, if any — used only to compute an
  // informational "effective ICR for this meal" line, never a dosing
  // suggestion.
  carbsG?: number | null;
  locale: string;
  t: (key: string) => string;
}) {
  if (boluses.length === 0) return null;

  const deliveredTotal = totalDeliveredUnits(boluses);
  const effectiveIcr = carbsG != null && carbsG > 0 && deliveredTotal > 0
    ? carbsG / deliveredTotal
    : null;

  return (
    <div className="gl-card" style={{ padding: "16px 20px", marginBottom: 16 }}>
      <p className="gl-label" style={{ marginBottom: 10 }}>
        {t("pumpBolusStripTitle").toUpperCase()}
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {boluses.map((b) => {
          const units = b.delivered_units ?? b.requested_units;
          if (units == null) return null;
          return (
            <p key={b.id} style={{ fontSize: "0.8125rem", color: "var(--fg-muted)" }}>
              💉 {fmtUnits(units, locale)}u {t("pumpAtLabel")} {fmtTime(b.started_at)}
              {b.iob_at_bolus != null && (
                <> · {t("pumpBolusIobWasLabel")} {fmtUnits(b.iob_at_bolus, locale)}u</>
              )}
              {" · "}
              {b.is_automatic ? t("pumpBolusAutomaticShort") : t("pumpBolusManualShort")}
              {b.is_correction ? <> · {t("pumpBolusCorrectionShort")}</> : null}
            </p>
          );
        })}
      </div>
      {effectiveIcr != null && (
        <p style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)", marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border-faint)" }}>
          {t("mealIcrEffectiveLabel")}: <strong style={{ color: "var(--fg)" }}>{fmtUnits(effectiveIcr, locale)} {t("reportsIcrUnit")}</strong>
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page component                                                     */
/* ------------------------------------------------------------------ */

export default function MealDetailPage() {
  const { t, locale } = useI18n();
  const params = useParams();
  const id = params.id as string;

  const [data, setData] = useState<MealImpactResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [boluses, setBoluses] = useState<Bolus[]>([]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetch(`${API}/meals/${id}/impact`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed");
        return res.json();
      })
      .then((json) => setData(json))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  const meal = data?.meal;

  // Bolus context (Tandem Mobi): boluses within +/-90min of the meal time.
  // Resilient by design — an older backend without /pump/boluses (404), a
  // network failure, or simply no boluses in range must all silently render
  // nothing rather than crash or show an error state.
  useEffect(() => {
    const mealTime = meal ? mealTimestamp(meal) : "";
    if (!mealTime) return;
    const mealEpoch = new Date(mealTime).getTime();
    if (!Number.isFinite(mealEpoch)) return;

    const WINDOW_MS = 90 * 60 * 1000;
    const start = new Date(mealEpoch - WINDOW_MS).toISOString();
    const end = new Date(mealEpoch + WINDOW_MS).toISOString();

    let cancelled = false;
    fetch(`${API}/pump/boluses?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("pump boluses fetch failed"))))
      .then((json) => {
        if (!cancelled && Array.isArray(json?.boluses)) setBoluses(json.boluses);
      })
      .catch(() => {
        if (!cancelled) setBoluses([]);
      });

    return () => {
      cancelled = true;
    };
  }, [meal]);
  const impact = data?.impact;
  const curve = data?.glucose_curve || [];
  const similar = data?.similar_meals || [];

  // The backend finalizes analyses at 8h and never reports a meal as pending
  // past 2h — but the UI must not depend on that. Hard-cap "pending" client
  // side so a meal can never show the animated "in progress" screen forever
  // if the API keeps returning pending=true for some reason.
  const HARD_PENDING_CAP_MS = 4 * 60 * 60 * 1000; // 4h
  const apiPending = data?.pending || data?.status === 'pending';
  const mealTimeForAge = meal ? mealTimestamp(meal) : "";
  const mealAgeMs = mealTimeForAge ? Date.now() - new Date(mealTimeForAge).getTime() : null;
  const pending = apiPending && (mealAgeMs == null || mealAgeMs < HARD_PENDING_CAP_MS);
  // Terminal state: not (or no longer) pending, but there's still no impact
  // to show — e.g. the meal aged past the cap, or the backend returned
  // insufficient_data. Render a clear message instead of leaving a blank gap.
  const impactUnavailable = !pending && !impact && meal != null;
  const availableIn = data?.available_in_minutes ?? data?.ready_in_minutes;

  return (
    <div className="gl-page">
      <Sidebar />

      <main className="gl-main" style={{ maxWidth: 1100 }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 32,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <a
              href="/meals"
              className="gl-btn"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "6px 12px",
                fontSize: "0.8125rem",
              }}
            >
              ← {t("impactBackToMeals")}
            </a>
            <div>
              <h1
                style={{
                  fontFamily: "var(--font-sans)",
                  fontWeight: 700,
                  fontSize: "1.75rem",
                  color: "var(--fg)",
                  letterSpacing: "-0.01em",
                }}
              >
                {t("impactTitle")}
              </h1>
              <p style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)", marginTop: 4 }}>
                {t("impactSubtitle")}
              </p>
            </div>
          </div>
          <LangSwitcher />
        </div>

        {/* Loading */}
        {loading && (
          <div style={{ textAlign: "center", padding: 64 }}>
            <div style={{ fontSize: "2rem", marginBottom: 12, animation: "pulse 2s infinite" }}>
              ◌
            </div>
            <p className="gl-body">{t("loadingData")}</p>
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="gl-card" style={{ padding: 64, textAlign: "center" }}>
            <div style={{ fontSize: "3rem", marginBottom: 16, opacity: 0.4 }}>⚠</div>
            <h2
              style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--fg)", marginBottom: 8 }}
            >
              {t("impactError")}
            </h2>
            <p className="gl-body">{t("impactErrorDesc")}</p>
          </div>
        )}

        {/* Content */}
        {!loading && !error && meal && (
          <>
            {/* Meal info card */}
            <div
              className="gl-card"
              style={{
                padding: "20px 24px",
                display: "flex",
                alignItems: "flex-start",
                gap: 20,
                marginBottom: 24,
              }}
            >
              {/* Photo */}
              {mealPhotoSrc(meal) ? (
                <div
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: "var(--radius-md)",
                    overflow: "hidden",
                    flexShrink: 0,
                    background: "var(--surface-sunken)",
                  }}
                >
                  <img
                    src={mealPhotoSrc(meal)!}
                    alt={mealDescription(meal)}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: "var(--radius-md)",
                    background: "var(--primary-tint)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "2rem",
                    flexShrink: 0,
                  }}
                >
                  {MEAL_ICONS[meal.meal_type] || "◇"}
                </div>
              )}

              {/* Details */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                    marginBottom: 6,
                  }}
                >
                  <span
                    className="gl-badge"
                    style={{ background: "var(--primary-tint)", color: "var(--primary)" }}
                  >
                    {MEAL_ICONS[meal.meal_type] || "◇"} {t(meal.meal_type)}
                  </span>
                  <span
                    style={{
                      fontSize: "0.6875rem",
                      color: "var(--fg-faint)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {fmtTime(mealTimestamp(meal))}
                  </span>
                </div>
                <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--fg)", marginBottom: 4 }}>
                  {mealDescription(meal)}
                </p>
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: "0.8125rem" }}>
                  {meal.estimated_carbs != null && (
                    <span style={{ color: "var(--fg-muted)" }}>
                      <span style={{ fontWeight: 600 }}>{meal.estimated_carbs}</span> {t("carbsUnit")}
                    </span>
                  )}
                  {meal.photo_analysis_parsed?.net_carbs != null && (
                    <span style={{ color: "var(--fg-muted)" }}>
                      {t("netCarbs")}: <span style={{ fontWeight: 600 }}>{Math.round(meal.photo_analysis_parsed.net_carbs)}</span>g
                    </span>
                  )}
                </div>

                {/* Food breakdown */}
                {meal.photo_analysis_parsed?.foods && meal.photo_analysis_parsed.foods.length > 0 && (
                  <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {meal.photo_analysis_parsed.foods.map((food, i) => (
                      <span
                        key={i}
                        style={{
                          padding: "4px 10px",
                          borderRadius: "var(--radius-pill)",
                          background: "var(--surface-sunken)",
                          fontSize: "0.75rem",
                          color: "var(--fg-muted)",
                        }}
                      >
                        {food.name} {(food.carbs_g != null || food.estimated_carbs_g != null) && `(${Math.round(foodCarbsG(food))}g)`}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bolus context strip (Tandem Mobi) — informational only */}
            <BolusStrip boluses={boluses} carbsG={meal.estimated_carbs} locale={locale} t={t} />

            {/* Pending state */}
            {pending && (() => {
              const locale = typeof window !== "undefined" ? (localStorage.getItem("gl-lang") || "pt") : "pt";
              const isPt = locale === "pt";
              const avail = availableIn || data?.available_in_minutes || data?.ready_in_minutes || 120;
              const elapsed = data?.elapsed_minutes || Math.round(120 - avail);
              const elapsedPct = data?.elapsed_pct || Math.min(95, (elapsed / 120) * 100);
              const baseline = data?.baseline_mg ?? null;
              const sinceMeal: { time: string; value: number }[] = data?.glucose_since_meal || [];

              // Parse foods from meal
              const foods = meal?.photo_analysis_parsed?.foods || [];
              const carbFoods = foods.filter((f) => foodCarbsG(f) > 0);
              const totalNetCarbs = meal?.photo_analysis_parsed?.net_carbs ?? meal?.estimated_carbs ?? 0;

              // GI-based expectations
              const giModel: Record<string, { peakTime: number; absorptionEnd: number; mgPerGram: number; labelPt: string; labelEn: string; color: string }> = {
                alto: { peakTime: 45, absorptionEnd: 90, mgPerGram: 3.0, labelPt: "IG Alto", labelEn: "High GI", color: "#ef4444" },
                medio: { peakTime: 75, absorptionEnd: 150, mgPerGram: 2.5, labelPt: "IG Médio", labelEn: "Med GI", color: "#f59e0b" },
                baixo: { peakTime: 120, absorptionEnd: 210, mgPerGram: 1.8, labelPt: "IG Baixo", labelEn: "Low GI", color: "#4ade80" },
              };

              // Calculate expected impact per food
              const expectedImpacts = carbFoods.map((f) => {
                const gi = giModel[f.gi_estimate?.toLowerCase() || "medio"] || giModel.medio;
                const netC = Math.max(0, foodCarbsG(f) - (f.fiber_g || 0));
                return {
                  name: f.name || "Food",
                  netCarbs: Math.round(netC),
                  giLabel: isPt ? gi.labelPt : gi.labelEn,
                  giColor: gi.color,
                  expectedRise: Math.round(netC * gi.mgPerGram),
                  peakTime: gi.peakTime,
                  absorptionEnd: gi.absorptionEnd,
                };
              });

              // Composite expected peak
              const totalExpectedRise = expectedImpacts.reduce((s, e) => s + e.expectedRise, 0);
              const highGiFoods = carbFoods.filter((f) => (f.gi_estimate || "").includes("alto"));
              const highGiCarbs = highGiFoods.reduce((s, f) => s + Math.max(0, foodCarbsG(f) - (f.fiber_g || 0)), 0);
              // Composite peak is dominated by high GI foods (peak ~45min), medium GI contributes to secondary wave
              const expectedPeakTime = highGiCarbs > totalNetCarbs * 0.4 ? 45 : 75;
              const expectedPeakMg = baseline != null ? baseline + totalExpectedRise : null;

              // Live glucose tracking
              const latestLive = sinceMeal.length > 0 ? sinceMeal[sinceMeal.length - 1].value : null;
              const firstLive = sinceMeal.length > 0 ? sinceMeal[0].value : null;
              const liveDelta = latestLive != null && firstLive != null ? latestLive - firstLive : null;
              let livePeak = 0;
              sinceMeal.forEach((p) => { if (p.value > livePeak) livePeak = p.value; });
              const livePeakDelta = firstLive != null ? livePeak - firstLive : null;

              // Format time ago
              const mealTime = meal?.meal_time || meal?.timestamp || meal?.created_at || "";
              const mealDate = mealTime ? new Date(mealTime) : null;
              const minutesAgo = mealDate ? Math.round((Date.now() - mealDate.getTime()) / 60000) : null;
              const fmtAgo = (m: number) => m < 60 ? `${m}min` : `${Math.floor(m/60)}h${m%60 > 0 ? m%60+"m" : ""}`;

              // Mini sparkline SVG for live data
              const liveSparkline = sinceMeal.length >= 3 ? (() => {
                const W = 400, H = 100, PL = 40, PR = 10, PT = 10, PB = 24;
                const CW = W - PL - PR, CH = H - PT - PB;
                const vals = sinceMeal.map(p => p.value);
                const mn = Math.min(...vals) - 5, mx = Math.max(...vals) + 5;
                const xs = (i: number) => PL + (i / (sinceMeal.length - 1)) * CW;
                const ys = (v: number) => PT + ((mx - v) / (mx - mn)) * CH;
                const pathD = sinceMeal.map((p, i) => `${i === 0 ? "M" : "L"}${xs(i).toFixed(1)},${ys(p.value).toFixed(1)}`).join(" ");
                const areaD = pathD + ` L${xs(sinceMeal.length-1).toFixed(1)},${ys(mn).toFixed(1)} L${xs(0).toFixed(1)},${ys(mn).toFixed(1)} Z`;
                // Baseline horizontal
                const blY = baseline != null ? ys(baseline) : null;
                // Expected peak horizontal
                const epY = expectedPeakMg != null ? ys(expectedPeakMg) : null;
                // Y ticks
                const yStep = (mx - mn) > 60 ? 20 : 10;
                const yTicks: number[] = [];
                for (let v = Math.ceil(mn / yStep) * yStep; v <= mx; v += yStep) yTicks.push(v);
                return (
                  <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
                    {/* Y gridlines */}
                    {yTicks.map(v => (
                      <g key={v}><line x1={PL} y1={ys(v)} x2={PL+CW} y2={ys(v)} stroke="var(--border-faint)" strokeWidth={1} strokeDasharray="3,3" />
                      <text x={PL-6} y={ys(v)+3} textAnchor="end" fill="var(--fg-faint)" fontSize="9" fontFamily="var(--font-mono)">{v}</text></g>
                    ))}
                    {/* Baseline */}
                    {blY != null && <line x1={PL} y1={blY} x2={PL+CW} y2={blY} stroke="var(--fg-faint)" strokeWidth={1} strokeDasharray="6,4" opacity={0.6} />}
                    {blY != null && <text x={PL+CW+2} y={blY+3} fill="var(--fg-faint)" fontSize="8" fontFamily="var(--font-mono)">{baseline}</text>}
                    {/* Expected peak line */}
                    {epY != null && <line x1={PL} y1={epY} x2={PL+CW} y2={epY} stroke="#f59e0b" strokeWidth={1} strokeDasharray="4,3" opacity={0.5} />}
                    {epY != null && <text x={PL+CW+2} y={epY+3} fill="#f59e0b" fontSize="8" fontFamily="var(--font-mono)" opacity={0.7}>~{expectedPeakMg}</text>}
                    {/* Area */}
                    <path d={areaD} fill="var(--teal-500)" opacity={0.1} />
                    {/* Line */}
                    <path d={pathD} fill="none" stroke="var(--teal-700)" strokeWidth={2} strokeLinejoin="round" />
                    {/* Points */}
                    {sinceMeal.map((p, i) => <circle key={i} cx={xs(i)} cy={ys(p.value)} r={2} fill={glucoseColor(p.value)} />)}
                    {/* Latest point highlight */}
                    {sinceMeal.length > 0 && (() => { const last = sinceMeal[sinceMeal.length-1]; return <circle cx={xs(sinceMeal.length-1)} cy={ys(last.value)} r={4} fill={glucoseColor(last.value)} stroke="var(--surface)" strokeWidth={2} />; })()}
                  </svg>
                );
              })() : null;

              return (
              <div style={{ marginBottom: 24 }}>
                {/* Header card */}
                <div className="gl-card" style={{ padding: 0, overflow: "hidden", marginBottom: 16 }}>
                  {/* Top accent bar */}
                  <div style={{ height: 4, background: "linear-gradient(90deg, var(--primary), #f59e0b, var(--primary))", opacity: 0.7 }} />
                  
                  <div style={{ padding: "24px 24px 20px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                      <span style={{ fontSize: "1.5rem" }}>⏳</span>
                      <div>
                        <h2 style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--fg)" }}>
                          {isPt ? "Análise em Andamento" : "Analysis in Progress"}
                        </h2>
                        <p style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)", marginTop: 2 }}>
                          {isPt
                            ? `Coletando dados de glicose — falta${avail === 1 ? "" : "m"} ~${avail} minuto${avail !== 1 ? "s" : ""} para a análise completa`
                            : `Collecting glucose data — ~${avail} minute${avail !== 1 ? "s" : ""} until full analysis`}
                        </p>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div style={{ position: "relative", marginBottom: 8 }}>
                      <div style={{ width: "100%", height: 8, borderRadius: 4, background: "var(--surface-sunken)", overflow: "hidden" }}>
                        <div style={{ width: `${elapsedPct}%`, height: "100%", borderRadius: 4, background: "linear-gradient(90deg, var(--primary), #a78bfa)", transition: "width 0.5s ease-out" }} />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: "0.6875rem", color: "var(--fg-faint)" }}>
                        <span>{isPt ? "Refeição" : "Meal"} {minutesAgo != null ? `(${fmtAgo(minutesAgo)} atrás)` : ""}</span>
                        <span>{isPt ? "Análise completa" : "Full analysis"}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live glucose since meal */}
                {sinceMeal.length >= 3 && (
                  <div className="gl-card" style={{ padding: 0, overflow: "hidden", marginBottom: 16 }}>
                    <div style={{ padding: "16px 20px 8px" }}>
                      <p style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--fg-subtle)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
                        {isPt ? "📈 Glicose em Tempo Real (desde a refeição)" : "📈 Live Glucose (since meal)"}
                      </p>
                    </div>
                    <div style={{ padding: "0 20px 8px" }}>
                      {liveSparkline}
                    </div>
                    <div style={{ padding: "0 20px 16px", display: "flex", gap: 20, flexWrap: "wrap" }}>
                      {baseline != null && (
                        <div style={{ textAlign: "center" }}>
                          <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", textTransform: "uppercase" }}>{isPt ? "Base" : "Baseline"}</span>
                          <p style={{ fontWeight: 700, fontSize: "1.125rem", color: "var(--fg-muted)", fontVariantNumeric: "tabular-nums" }}>{baseline}</p>
                        </div>
                      )}
                      {firstLive != null && (
                        <div style={{ textAlign: "center" }}>
                          <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", textTransform: "uppercase" }}>{isPt ? "Na hora" : "At meal"}</span>
                          <p style={{ fontWeight: 700, fontSize: "1.125rem", color: glucoseColor(firstLive), fontVariantNumeric: "tabular-nums" }}>{firstLive}</p>
                        </div>
                      )}
                      {livePeakDelta != null && livePeakDelta > 0 && (
                        <div style={{ textAlign: "center" }}>
                          <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", textTransform: "uppercase" }}>{isPt ? "Pico atual" : "Current peak"}</span>
                          <p style={{ fontWeight: 700, fontSize: "1.125rem", color: glucoseColor(livePeak), fontVariantNumeric: "tabular-nums" }}>+{livePeakDelta}</p>
                        </div>
                      )}
                      {latestLive != null && (
                        <div style={{ textAlign: "center" }}>
                          <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", textTransform: "uppercase" }}>{isPt ? "Agora" : "Now"}</span>
                          <p style={{ fontWeight: 700, fontSize: "1.125rem", color: glucoseColor(latestLive), fontVariantNumeric: "tabular-nums" }}>{latestLive} {liveDelta != null && <span style={{ fontSize: "0.75rem", color: liveDelta > 0 ? "var(--gluc-high)" : "var(--gluc-in-range)" }}>{liveDelta >= 0 ? "+" : ""}{liveDelta}</span>}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Expected impact based on GI */}
                {expectedImpacts.length > 0 && (
                  <div className="gl-card" style={{ padding: 0, overflow: "hidden", marginBottom: 16 }}>
                    <div style={{ padding: "16px 20px 12px", borderBottom: "1px solid var(--border-faint)" }}>
                      <p style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--fg-subtle)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                        {isPt ? "🔮 Expectativa de Impacto (baseado no IG)" : "🔮 Expected Impact (GI-based)"}
                      </p>
                    </div>
                    <div style={{ padding: "12px 20px 16px" }}>
                      {/* Composite expectation */}
                      <div style={{ display: "flex", gap: 16, marginBottom: 16, padding: "12px 16px", borderRadius: "var(--radius-md)", background: "rgba(167,139,250,0.06)", border: "1px solid rgba(167,139,250,0.15)" }}>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--fg)", marginBottom: 4 }}>
                            {isPt ? "Expectativa geral" : "Overall expectation"}
                          </p>
                          <p style={{ fontSize: "0.75rem", color: "var(--fg-muted)", lineHeight: 1.5 }}>
                            {isPt
                              ? `${Math.round(totalNetCarbs)}g carboidratos líquidos → expectativa de +${totalExpectedRise} mg/dL em ${expectedPeakTime}min`
                              : `${Math.round(totalNetCarbs)}g net carbs → expected +${totalExpectedRise} mg/dL at ${expectedPeakTime}min`}
                          </p>
                        </div>
                        {expectedPeakMg != null && (
                          <div style={{ textAlign: "center", minWidth: 80 }}>
                            <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", textTransform: "uppercase" }}>{isPt ? "Pico esperado" : "Expected peak"}</span>
                            <p style={{ fontWeight: 700, fontSize: "1.25rem", color: "#a78bfa", fontVariantNumeric: "tabular-nums" }}>~{expectedPeakMg}</p>
                            <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)" }}>mg/dL</span>
                          </div>
                        )}
                      </div>

                      {/* Per-food expectations */}
                      <div style={{ display: "grid", gap: 8 }}>
                        {expectedImpacts.sort((a, b) => b.expectedRise - a.expectedRise).map((imp, i) => (
                          <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 12, alignItems: "center", padding: "8px 12px", borderRadius: "var(--radius-md)", borderLeft: `3px solid ${imp.giColor}` }}>
                            <div>
                              <span style={{ fontWeight: 600, fontSize: "0.8125rem", color: "var(--fg)" }}>{imp.name}</span>
                              <span style={{ marginLeft: 8, fontSize: "0.6875rem", padding: "1px 6px", borderRadius: "var(--radius-pill)", background: imp.giColor + "14", color: imp.giColor, fontWeight: 600 }}>{imp.giLabel}</span>
                            </div>
                            <span style={{ fontSize: "0.75rem", color: "var(--fg-muted)", fontVariantNumeric: "tabular-nums" }}>{imp.netCarbs}g carb</span>
                            <span style={{ fontWeight: 700, fontSize: "0.8125rem", color: imp.giColor, fontVariantNumeric: "tabular-nums" }}>+{imp.expectedRise} mg/dL</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Timeline expectation */}
                {expectedImpacts.length > 0 && (
                  <div className="gl-card" style={{ padding: 0, overflow: "hidden", marginBottom: 16 }}>
                    <div style={{ padding: "16px 20px 12px", borderBottom: "1px solid var(--border-faint)" }}>
                      <p style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--fg-subtle)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                        {isPt ? "🕐 Linha do Tempo de Digestão" : "🕐 Digestion Timeline"}
                      </p>
                    </div>
                    <div style={{ padding: "16px 20px" }}>
                      {[
                        { label: isPt ? "0-15 min" : "0-15 min", desc: isPt ? "Início da digestão. Açúcares simples (IG Alto) começam a ser absorvidos." : "Digestion begins. Simple sugars (High GI) start absorbing.", color: "#ef4444", active: elapsed < 15 },
                        { label: isPt ? "15-45 min" : "15-45 min", desc: isPt ? "Pico dos carboidratos rápidos (pão, suco, açúcar). Maior impacto na glicose." : "Peak of fast carbs (bread, juice, sugar). Highest glucose impact.", color: "#ef4444", active: elapsed >= 15 && elapsed < 45 },
                        { label: isPt ? "45-75 min" : "45-75 min", desc: isPt ? "Carboidratos médios (frutas, mel) atingem pico. Glicose começa a estabilizar." : "Medium carbs (fruits, honey) peak. Glucose starts stabilizing.", color: "#f59e0b", active: elapsed >= 45 && elapsed < 75 },
                        { label: isPt ? "75-120 min" : "75-120 min", desc: isPt ? "Carboidratos lentos (feijão, fibras) ainda sendo digeridos. Glicose em declínio." : "Slow carbs (beans, fiber) still digesting. Glucose declining.", color: "#4ade80", active: elapsed >= 75 && elapsed < 120 },
                        { label: isPt ? "120+ min" : "120+ min", desc: isPt ? "Digestão completa. Análise de impacto disponível." : "Digestion complete. Impact analysis available.", color: "var(--primary)", active: elapsed >= 120 },
                      ].map((phase, i) => (
                        <div key={i} style={{ display: "flex", gap: 12, marginBottom: i < 4 ? 12 : 0 }}>
                          {/* Timeline dot + line */}
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 20 }}>
                            <div style={{ width: 10, height: 10, borderRadius: 5, background: phase.active ? phase.color : "var(--border)", border: phase.active ? `2px solid ${phase.color}` : "none", flexShrink: 0, boxShadow: phase.active ? `0 0 8px ${phase.color}44` : "none" }} />
                            {i < 4 && <div style={{ width: 2, flex: 1, background: phase.active ? phase.color : "var(--border-faint)" }} />}
                          </div>
                          {/* Content */}
                          <div style={{ paddingBottom: i < 4 ? 0 : 0 }}>
                            <p style={{ fontWeight: 600, fontSize: "0.8125rem", color: phase.active ? phase.color : "var(--fg-muted)", marginBottom: 2 }}>
                              {phase.label} {phase.active && <span style={{ fontWeight: 400, fontSize: "0.6875rem" }}>← {isPt ? "agora" : "now"}</span>}
                            </p>
                            <p style={{ fontSize: "0.75rem", color: "var(--fg-subtle)", lineHeight: 1.4 }}>{phase.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Disclaimer */}
                <div style={{ padding: "14px 18px", borderRadius: "var(--radius-md)", background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.15)", marginBottom: 16 }}>
                  <p style={{ fontSize: "0.75rem", color: "var(--fg-subtle)", lineHeight: 1.5 }}>
                    <span style={{ fontWeight: 700, color: "#f59e0b" }}>⚠ {isPt ? "Expectativa" : "Disclaimer"}:</span>{" "}
                    {isPt
                      ? "Essas previsões são baseadas no índice glicêmico (IG) de cada alimento e servem como referência. O impacto real depende da porção exata, combinação de alimentos (fibras e gorduras retardam a absorção), e resposta individual do corpo. A análise completa será disponível após 2 horas de dados contínuos."
                      : "These predictions are based on the glycemic index (GI) of each food and serve as reference only. Actual impact depends on exact portions, food combinations (fiber and fat slow absorption), and individual response. Full analysis available after 2 hours of continuous data."}
                  </p>
                </div>

                {/* Digestion Timeline component (from FoodDigestionTimeline) */}
                {carbFoods.length > 0 && (
                  <FoodDigestionTimeline
                    foods={carbFoods}
                    netCarbs={totalNetCarbs}
                    t={t}
                  />
                )}
              </div>
              );
            })()}

            {/* Terminal state: not pending, but no impact data ever showed up */}
            {impactUnavailable && (
              <div className="gl-card" style={{ padding: 48, textAlign: "center", marginBottom: 24 }}>
                <div style={{ fontSize: "2.5rem", marginBottom: 16, opacity: 0.4 }}>—</div>
                <h2 style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--fg)", marginBottom: 8 }}>
                  {t("impactUnavailableTitle")}
                </h2>
                <p className="gl-body">{t("impactUnavailableDesc")}</p>
              </div>
            )}

            {/* Impact summary cards */}
            {impact && !pending && (
              <div style={{ marginBottom: 24 }}>
                <p className="gl-label" style={{ marginBottom: 12 }}>
                  {t("impactSummary")}
                </p>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: 12,
                  }}
                >
                  {/* Baseline */}
                  <div className="gl-card" style={{ padding: 16, textAlign: "center" }}>
                    <p className="gl-label" style={{ marginBottom: 8 }}>
                      {t("impactBaseline")}
                    </p>
                    <p className="gl-stat" style={{ color: glucoseColor(impact.baseline_mg) }}>
                      {impact.baseline_mg}
                    </p>
                    <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)" }}>mg/dL</p>
                  </div>

                  {/* Peak */}
                  <div className="gl-card" style={{ padding: 16, textAlign: "center" }}>
                    <p className="gl-label" style={{ marginBottom: 8 }}>
                      {t("impactPeak")}
                    </p>
                    <p className="gl-stat" style={{ color: glucoseColor(impact.peak_mg) }}>
                      {impact.peak_mg}
                    </p>
                    <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)" }}>mg/dL</p>
                  </div>

                  {/* Rise */}
                  <div className="gl-card" style={{ padding: 16, textAlign: "center" }}>
                    <p className="gl-label" style={{ marginBottom: 8 }}>
                      {t("impactRise")}
                    </p>
                    <p className="gl-stat" style={{ color: riseColor(impact.rise_mg) }}>
                      +{impact.rise_mg}
                    </p>
                    <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)" }}>mg/dL</p>
                  </div>

                  {/* Peak time */}
                  <div className="gl-card" style={{ padding: 16, textAlign: "center" }}>
                    <p className="gl-label" style={{ marginBottom: 8 }}>
                      {t("impactPeakTime")}
                    </p>
                    <p className="gl-stat" style={{ color: "var(--fg)" }}>
                      {impact.peak_time_minutes}
                    </p>
                    <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)" }}>{t("impactMinutes")}</p>
                  </div>

                  {/* Recovery time */}
                  <div className="gl-card" style={{ padding: 16, textAlign: "center" }}>
                    <p className="gl-label" style={{ marginBottom: 8 }}>
                      {t("impactRecoveryTime")}
                    </p>
                    <p className="gl-stat" style={{ color: "var(--fg)" }}>
                      {impact.recovery_time_minutes != null ? impact.recovery_time_minutes : "--"}
                    </p>
                    <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)" }}>{t("impactMinutes")}</p>
                  </div>

                  {/* AUC */}
                  <div className="gl-card" style={{ padding: 16, textAlign: "center" }}>
                    <p className="gl-label" style={{ marginBottom: 8 }}>
                      AUC
                    </p>
                    <p className="gl-stat" style={{ color: "var(--fg)" }}>
                      {Math.round(impact.auc_above_baseline)}
                    </p>
                    <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)" }}>mg/dL·min</p>
                  </div>
                </div>
              </div>
            )}

            {/* Glucose curve chart — hero element */}
            {impact && !pending && curve.length >= 2 && (
              <div style={{ marginBottom: 24 }}>
                <GlucoseCurveChart
                  curve={curve}
                  impact={impact}
                  mealTime={mealTimestamp(meal)}
                  t={t}
                />
              </div>
            )}

            {/* Food Digestion Timeline */}
            {meal.photo_analysis_parsed?.foods && meal.photo_analysis_parsed.foods.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <FoodDigestionTimeline
                  foods={meal.photo_analysis_parsed.foods}
                  netCarbs={meal.photo_analysis_parsed.net_carbs}
                  t={t}
                />
              </div>
            )}

            {/* Similar meals */}
            {!pending && similar.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <p className="gl-label" style={{ marginBottom: 12 }}>
                  {t("impactSimilarMeals")}
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
                  {similar.map((sm) => (
                    <a
                      key={sm.id}
                      href={`/meals/${sm.id}`}
                      style={{ textDecoration: "none", color: "inherit" }}
                    >
                      <div
                        className="gl-card"
                        style={{
                          padding: "14px 18px",
                          cursor: "pointer",
                          transition: "all var(--dur-base) var(--ease-out)",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = "var(--primary)";
                          e.currentTarget.style.boxShadow = "var(--shadow-md)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = "var(--border)";
                          e.currentTarget.style.boxShadow = "var(--shadow-sm)";
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            marginBottom: 8,
                          }}
                        >
                          <span
                            className="gl-badge"
                            style={{ background: "var(--primary-tint)", color: "var(--primary)" }}
                          >
                            {MEAL_ICONS[sm.meal_type] || "◇"} {t(sm.meal_type)}
                          </span>
                          <span
                            style={{
                              fontSize: "0.6875rem",
                              color: "var(--fg-faint)",
                              fontFamily: "var(--font-mono)",
                            }}
                          >
                            {fmtTime(sm.timestamp)}
                          </span>
                        </div>
                        <p
                          style={{
                            fontSize: "0.8125rem",
                            fontWeight: 500,
                            color: "var(--fg)",
                            marginBottom: 8,
                          }}
                        >
                          {sm.description || t("impactSimilarMeal")}
                        </p>
                        {sm.impact && (
                          <div
                            style={{
                              display: "flex",
                              gap: 16,
                              fontSize: "0.75rem",
                              color: "var(--fg-muted)",
                            }}
                          >
                            <span>
                              {t("impactRise")}:{" "}
                              <span style={{ fontWeight: 600, color: riseColor(sm.impact.rise_mg) }}>
                                +{sm.impact.rise_mg}
                              </span>
                            </span>
                            <span>
                              {t("impactPeakTime")}:{" "}
                              <span style={{ fontWeight: 600 }}>{sm.impact.peak_time_minutes}m</span>
                            </span>
                            <span>
                              {t("impactPeak")}:{" "}
                              <span style={{ fontWeight: 600 }}>{sm.impact.peak_mg}</span>
                            </span>
                          </div>
                        )}
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Footer */}
        <p
          style={{
            textAlign: "center",
            fontSize: "0.6875rem",
            color: "var(--fg-faint)",
            marginTop: 40,
          }}
        >
          Glicemia · {t("footerText")} · {new Date().getFullYear()}
        </p>
      </main>
      <MobileNav />
    </div>
  );
}
