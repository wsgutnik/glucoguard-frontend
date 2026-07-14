"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { API, glucoseColor } from "@/lib/api";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface FoodItem {
  name?: string;
  carbs_g?: number;
  fiber_g?: number;
  gi_estimate?: string;
}

interface LatestMeal {
  id: number;
  meal_type: string;
  estimated_carbs?: number;
  photo_path?: string;
  photo_url?: string;
  meal_time?: string;
  timestamp?: string;
  created_at?: string;
  notes?: string;
  photo_analysis?: string;
  photo_analysis_parsed?: {
    foods?: FoodItem[];
    total_carbs?: number;
    total_fiber?: number;
    net_carbs?: number;
    confidence?: string;
    notes?: string;
  };
}

interface GlucosePoint {
  time: string;
  value: number;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const MEAL_ICONS: Record<string, string> = {
  breakfast: "☀️",
  lunch: "🍱",
  dinner: "🌙",
  snack: "🍪",
};

const GI_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  alto: { bg: "rgba(239,68,68,0.08)", text: "#ef4444", dot: "#ef4444" },
  medio: { bg: "rgba(245,158,11,0.08)", text: "#f59e0b", dot: "#f59e0b" },
  baixo: { bg: "rgba(74,222,128,0.08)", text: "#4ade80", dot: "#4ade80" },
};

const GI_LABELS_PT: Record<string, string> = { alto: "IG Alto", medio: "IG Médio", baixo: "IG Baixo" };
const GI_LABELS_EN: Record<string, string> = { alto: "High GI", medio: "Med GI", baixo: "Low GI" };

const MEAL_KEYS_PT: Record<string, string> = {
  breakfast: "Café da manhã",
  lunch: "Almoço",
  dinner: "Jantar",
  snack: "Lanche",
};

/* ------------------------------------------------------------------ */
/*  Mini SVG sparkline for glucose post-meal                           */
/* ------------------------------------------------------------------ */

function PostMealSparkline({
  points,
  mealTime,
  currentGlucose,
}: {
  points: GlucosePoint[];
  mealTime: string;
  currentGlucose: number | null;
}) {
  const W = 320;
  const H = 80;
  const PAD = 4;

  if (points.length < 3) return null;

  const mealEpoch = new Date(mealTime).getTime();
  const mapped = points
    .map((p) => ({
      min: Math.round((new Date(p.time).getTime() - mealEpoch) / 60000),
      val: p.value,
    }))
    .filter((p) => p.min >= -10 && p.min <= 240);

  if (mapped.length < 3) return null;

  const maxMin = Math.max(mapped[mapped.length - 1].min, 60);
  const vals = mapped.map((p) => p.val);
  const minVal = Math.min(...vals) - 5;
  const maxVal = Math.max(...vals) + 5;

  const x = (m: number) => PAD + (m / maxMin) * (W - 2 * PAD);
  const y = (v: number) => PAD + ((maxVal - v) / (maxVal - minVal)) * (H - 2 * PAD);

  const pathD = mapped.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.min).toFixed(1)},${y(p.val).toFixed(1)}`).join(" ");

  // Area fill
  const areaD = pathD + ` L${x(mapped[mapped.length - 1].min).toFixed(1)},${y(minVal).toFixed(1)} L${x(mapped[0].min).toFixed(1)},${y(minVal).toFixed(1)} Z`;

  // Current glucose line
  const currentY = currentGlucose != null ? y(currentGlucose) : null;

  // Peak
  let peakIdx = 0;
  mapped.forEach((p, i) => { if (p.val > mapped[peakIdx].val) peakIdx = i; });
  const peak = mapped[peakIdx];

  // Latest
  const latest = mapped[mapped.length - 1];
  const delta = latest.val - mapped[0].val;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
      {/* Area */}
      <path d={areaD} fill="var(--teal-500)" opacity={0.1} />
      {/* Line */}
      <path d={pathD} fill="none" stroke="var(--teal-700)" strokeWidth={2} strokeLinejoin="round" />
      {/* Current glucose horizontal */}
      {currentY != null && (
        <line x1={PAD} y1={currentY} x2={W - PAD} y2={currentY} stroke="var(--gluc-in-range)" strokeWidth={1} strokeDasharray="4,3" opacity={0.5} />
      )}
      {/* Peak marker */}
      <circle cx={x(peak.min)} cy={y(peak.val)} r={4} fill={glucoseColor(peak.val)} stroke="var(--surface)" strokeWidth={2} />
      <text x={x(peak.min)} y={y(peak.val) - 8} textAnchor="middle" fill={glucoseColor(peak.val)} fontSize="9" fontWeight="700" fontFamily="var(--font-sans)">
        {peak.val}
      </text>
      {/* Latest point */}
      <circle cx={x(latest.min)} cy={y(latest.val)} r={3.5} fill="var(--teal-700)" stroke="var(--surface)" strokeWidth={1.5} />
      {/* Meal time marker */}
      <line x1={x(0)} y1={PAD} x2={x(0)} y2={H - PAD} stroke="var(--primary)" strokeWidth={1.5} strokeDasharray="3,3" opacity={0.6} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export default function LatestMealTracker({ currentGlucose }: { currentGlucose: number | null }) {
  const { t } = useI18n();
  const [meal, setMeal] = useState<LatestMeal | null>(null);
  const [curvePoints, setCurvePoints] = useState<GlucosePoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLatestMeal();
  }, []);

  async function loadLatestMeal() {
    try {
      // Fetch meals list
      const mealsRes = await fetch(`${API}/meals?limit=1`);
      if (!mealsRes.ok) return;
      const mealsData = await mealsRes.json();
      const meals = mealsData.meals || mealsData || [];
      if (meals.length === 0) { setLoading(false); return; }

      const latestMeal = meals[0];
      setMeal(latestMeal);

      // Fetch glucose readings since meal time
      const mealTime = latestMeal.meal_time || latestMeal.timestamp || latestMeal.created_at;
      if (!mealTime) { setLoading(false); return; }

      const dashRes = await fetch(`${API}/dashboard`);
      if (!dashRes.ok) { setLoading(false); return; }
      const dash = await dashRes.json();
      const readings = dash.recent_readings || [];
      const mealEpoch = new Date(mealTime).getTime();

      // Filter readings from 10min before meal to now
      const relevant = readings
        .filter((r: { time: string }) => {
          const t = new Date(r.time).getTime();
          return t >= mealEpoch - 10 * 60000;
        })
        .map((r: { time: string; value: number }) => ({ time: r.time, value: r.value }));

      setCurvePoints(relevant);
    } catch {
      // silently handle
    } finally {
      setLoading(false);
    }
  }

  if (loading || !meal) return null;

  const locale = typeof window !== "undefined" ? (localStorage.getItem("gl-lang") || "pt") : "pt";
  const isPt = locale === "pt";

  const mealTime = meal.meal_time || meal.timestamp || meal.created_at || "";
  const mealDate = mealTime ? new Date(mealTime) : null;
  const minutesAgo = mealDate ? Math.round((Date.now() - mealDate.getTime()) / 60000) : null;

  // Parse foods
  let foods: FoodItem[] = [];
  const parsed = meal.photo_analysis_parsed;
  if (parsed?.foods) {
    foods = parsed.foods;
  } else if (meal.photo_analysis) {
    try {
      const a = typeof meal.photo_analysis === "string" ? JSON.parse(meal.photo_analysis) : meal.photo_analysis;
      foods = a?.foods || [];
    } catch { /* ignore */ }
  }

  const carbs = meal.estimated_carbs ?? parsed?.total_carbs ?? 0;
  const netCarbs = parsed?.net_carbs ?? carbs;

  // Calculate glucose delta since meal
  const firstGlucose = curvePoints.length > 0 ? curvePoints[0].value : null;
  const lastGlucose = curvePoints.length > 0 ? curvePoints[curvePoints.length - 1].value : null;
  const delta = firstGlucose != null && lastGlucose != null ? lastGlucose - firstGlucose : null;

  // Find peak
  let peakVal = 0;
  curvePoints.forEach((p) => { if (p.value > peakVal) peakVal = p.value; });
  const peakDelta = firstGlucose != null ? peakVal - firstGlucose : null;

  // Time format
  const fmtMealTime = mealDate
    ? mealDate.toLocaleTimeString(isPt ? "pt-BR" : "en-US", { hour: "2-digit", minute: "2-digit" })
    : "";

  const fmtMinutes = (m: number) => {
    if (m < 60) return `${m}min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem > 0 ? `${h}h${rem}m` : `${h}h`;
  };

  return (
    <div className="gl-card" style={{ padding: 0, overflow: "hidden" }}>
      {/* Header */}
      <div
        style={{
          padding: "16px 20px 12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          borderBottom: "1px solid var(--border-faint)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: "1.25rem" }}>{MEAL_ICONS[meal.meal_type] || "🍽️"}</span>
          <div>
            <p style={{ fontWeight: 700, fontSize: "0.9375rem", color: "var(--fg)", lineHeight: 1.2 }}>
              {isPt ? "Última Refeição" : "Latest Meal"}
            </p>
            <p style={{ fontSize: "0.75rem", color: "var(--fg-subtle)", marginTop: 2 }}>
              {MEAL_KEYS_PT[meal.meal_type] || meal.meal_type} · {fmtMealTime}
              {minutesAgo != null && (
                <span style={{ color: "var(--fg-faint)", marginLeft: 8 }}>
                  · {isPt ? "há" : ""} {fmtMinutes(minutesAgo)}
                </span>
              )}
            </p>
          </div>
        </div>
        <a
          href={meal.id ? `/meals/${meal.id}` : "/meals"}
          className="gl-btn"
          style={{ fontSize: "0.75rem", padding: "4px 12px" }}
        >
          {isPt ? "Ver detalhes" : "Details"} →
        </a>
      </div>

      {/* Foods chips */}
      {foods.length > 0 && (
        <div style={{ padding: "12px 20px 0", display: "flex", gap: 6, flexWrap: "wrap" }}>
          {foods.slice(0, 6).map((food, i) => {
            const gi = food.gi_estimate?.toLowerCase() || "medio";
            const colors = GI_COLORS[gi] || GI_COLORS.medio;
            return (
              <span
                key={i}
                style={{
                  padding: "3px 8px",
                  borderRadius: "var(--radius-pill)",
                  background: colors.bg,
                  color: colors.text,
                  fontSize: "0.6875rem",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <span style={{ width: 5, height: 5, borderRadius: "50%", background: colors.dot }} />
                {food.name} {food.carbs_g != null ? `${Math.round(food.carbs_g)}g` : ""}
              </span>
            );
          })}
          {foods.length > 6 && (
            <span style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", alignSelf: "center" }}>
              +{foods.length - 6}
            </span>
          )}
        </div>
      )}

      {/* Carb summary */}
      <div style={{ padding: "10px 20px 0", display: "flex", gap: 16, fontSize: "0.8125rem" }}>
        <span style={{ color: "var(--fg-muted)" }}>
          <span style={{ fontWeight: 700, color: "var(--fg)" }}>{Math.round(carbs)}</span>g {isPt ? "carboidratos" : "carbs"}
        </span>
        {netCarbs != null && netCarbs !== carbs && (
          <span style={{ color: "var(--fg-faint)" }}>
            <span style={{ fontWeight: 600 }}>{Math.round(netCarbs)}</span>g {isPt ? "líquidos" : "net"}
          </span>
        )}
        {foods.length > 0 && (
          <span style={{ color: "var(--fg-faint)" }}>
            {foods.filter((f) => (f.gi_estimate || "").includes("alto")).length} {isPt ? "IG alto" : "high GI"}
          </span>
        )}
      </div>

      {/* Glucose progression */}
      {curvePoints.length >= 3 && (
        <div style={{ padding: "12px 20px 0" }}>
          <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", marginBottom: 6, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            {isPt ? "Progressão da glicose desde a refeição" : "Glucose progression since meal"}
          </p>
          <PostMealSparkline points={curvePoints} mealTime={mealTime} currentGlucose={currentGlucose} />
        </div>
      )}

      {/* Delta stats bar */}
      {curvePoints.length >= 2 && (
        <div
          style={{
            padding: "12px 20px 16px",
            display: "flex",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          {firstGlucose != null && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", marginBottom: 2, textTransform: "uppercase" }}>
                {isPt ? "Na hora" : "At meal"}
              </span>
              <span style={{ fontWeight: 700, fontSize: "1.125rem", color: glucoseColor(firstGlucose), fontVariantNumeric: "tabular-nums" }}>
                {firstGlucose}
              </span>
            </div>
          )}
          {delta != null && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", marginBottom: 2, textTransform: "uppercase" }}>
                {isPt ? "Variação" : "Change"}
              </span>
              <span style={{ fontWeight: 700, fontSize: "1.125rem", color: glucoseColor(lastGlucose || 0), fontVariantNumeric: "tabular-nums" }}>
                {delta >= 0 ? "+" : ""}{delta}
              </span>
            </div>
          )}
          {peakDelta != null && peakDelta > 0 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", marginBottom: 2, textTransform: "uppercase" }}>
                {isPt ? "Pico" : "Peak"}
              </span>
              <span style={{ fontWeight: 700, fontSize: "1.125rem", color: glucoseColor(peakVal), fontVariantNumeric: "tabular-nums" }}>
                +{peakDelta}
              </span>
            </div>
          )}
          {currentGlucose != null && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ fontSize: "0.625rem", color: "var(--fg-faint)", marginBottom: 2, textTransform: "uppercase" }}>
                {isPt ? "Agora" : "Now"}
              </span>
              <span style={{ fontWeight: 700, fontSize: "1.125rem", color: glucoseColor(currentGlucose), fontVariantNumeric: "tabular-nums" }}>
                {currentGlucose}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Photo thumbnail */}
      {(() => {
        const src = meal.photo_url || meal.photo_path;
        if (!src) return null;
        const photoUrl = src.startsWith("http") || src.startsWith("data:") || src.startsWith("/api/")
          ? src
          : `/api/glucacon/photos/${encodeURIComponent(src.split("/").pop() || src)}`;
        return (
          <div style={{ borderTop: "1px solid var(--border-faint)", maxHeight: 120, overflow: "hidden" }}>
            <img
              src={photoUrl}
              alt=""
              style={{
                width: "100%",
                height: 120,
                objectFit: "cover",
                display: "block",
                opacity: 0.7,
              }}
            />
          </div>
        );
      })()}
    </div>
  );
}
