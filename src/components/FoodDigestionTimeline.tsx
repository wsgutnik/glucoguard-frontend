"use client";

import { useI18n } from "@/i18n/provider";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface MealFood {
  name?: string;
  portion?: string;
  carbs_g?: number;
  fiber_g?: number;
  gi_estimate?: string; // "alto", "medio", "baixo"
}

interface Props {
  foods: MealFood[];
  netCarbs?: number | null;
  t: (key: string) => string;
}

/* ------------------------------------------------------------------ */
/*  GI-based digestion model                                           */
/* ------------------------------------------------------------------ */

// For each GI category, we model the glucose appearance curve:
// - peakTime: minutes after eating when blood glucose peaks
// - absorptionDuration: total time for carbs to be absorbed
// - peakFraction: fraction of total carb grams that appear as peak glucose impact
// - mgPerGram: approximate mg/dL rise per gram of carb for a child ~35kg

interface GIProfile {
  label: string;
  labelPt: string;
  color: string;
  bgColor: string;
  borderColor: string;
  peakTime: number;       // minutes to peak
  absorptionStart: number; // minutes until glucose starts rising
  absorptionEnd: number;   // minutes until all carbs absorbed
  mgPerGram: number;       // mg/dL rise per gram of net carb
  descriptionEn: string;
  descriptionPt: string;
  exampleFoods: string;
  exampleFoodsPt: string;
}

const GI_PROFILES: Record<string, GIProfile> = {
  alto: {
    label: "High GI",
    labelPt: "IG Alto",
    color: "#ef4444",
    bgColor: "rgba(239, 68, 68, 0.08)",
    borderColor: "rgba(239, 68, 68, 0.25)",
    peakTime: 45,
    absorptionStart: 5,
    absorptionEnd: 90,
    mgPerGram: 3.0,
    descriptionEn: "Quickly digested carbs cause rapid glucose spikes. Peak within 30-60 min.",
    descriptionPt: "Carboidratos de digestão rápida causam picos rápidos de glicose. Pico em 30-60 min.",
    exampleFoods: "White rice, bread, sugar, potatoes",
    exampleFoodsPt: "Arroz branco, pão, açúcar, batata",
  },
  medio: {
    label: "Medium GI",
    labelPt: "IG Médio",
    color: "#f59e0b",
    bgColor: "rgba(245, 158, 11, 0.08)",
    borderColor: "rgba(245, 158, 11, 0.25)",
    peakTime: 75,
    absorptionStart: 10,
    absorptionEnd: 150,
    mgPerGram: 2.5,
    descriptionEn: "Moderate digestion speed. Gradual rise with peak around 60-90 min.",
    descriptionPt: "Velocidade de digestão moderada. Elevação gradual com pico em 60-90 min.",
    exampleFoods: "Whole wheat, fruits, honey",
    exampleFoodsPt: "Pão integral, frutas, mel",
  },
  baixo: {
    label: "Low GI",
    labelPt: "IG Baixo",
    color: "#4ade80",
    bgColor: "rgba(74, 222, 128, 0.08)",
    borderColor: "rgba(74, 222, 128, 0.25)",
    peakTime: 120,
    absorptionStart: 15,
    absorptionEnd: 210,
    mgPerGram: 1.8,
    descriptionEn: "Slowly digested. Fiber and protein delay absorption. Gradual, sustained release.",
    descriptionPt: "Digestão lenta. Fibras e proteínas atrasam a absorção. Liberação gradual e sustentada.",
    exampleFoods: "Beans, vegetables, meat, nuts",
    exampleFoodsPt: "Feijão, vegetais, carne, nozes",
  },
};

function getGIProfile(giEstimate?: string): GIProfile {
  if (!giEstimate) return GI_PROFILES.medio;
  const lower = giEstimate.toLowerCase().trim();
  if (lower.includes("alto") || lower.includes("high")) return GI_PROFILES.alto;
  if (lower.includes("baixo") || lower.includes("low")) return GI_PROFILES.baixo;
  return GI_PROFILES.medio;
}

// Generate a simplified glucose appearance curve for a food item
function generateFoodCurve(
  food: MealFood,
  points: number = 50
): { time: number; glucose: number }[] {
  const gi = getGIProfile(food.gi_estimate);
  const netCarbs = Math.max(0, (food.carbs_g || 0) - (food.fiber_g || 0));
  if (netCarbs === 0) return [];

  const totalRise = netCarbs * gi.mgPerGram;
  const curve: { time: number; glucose: number }[] = [];

  for (let i = 0; i < points; i++) {
    const t = (i / (points - 1)) * 240; // 0-240 min
    let glucose = 0;

    if (t < gi.absorptionStart) {
      glucose = 0;
    } else if (t <= gi.peakTime) {
      // Rising phase - sigmoid-like curve
      const progress = (t - gi.absorptionStart) / (gi.peakTime - gi.absorptionStart);
      glucose = totalRise * Math.pow(progress, 1.5);
    } else if (t <= gi.absorptionEnd) {
      // Falling phase - exponential decay
      const progress = (t - gi.peakTime) / (gi.absorptionEnd - gi.peakTime);
      glucose = totalRise * Math.exp(-2.5 * progress);
    } else {
      glucose = totalRise * Math.exp(-2.5) * Math.exp(-0.02 * (t - gi.absorptionEnd));
    }

    curve.push({ time: Math.round(t), glucose: Math.round(glucose * 10) / 10 });
  }

  return curve;
}

/* ------------------------------------------------------------------ */
/*  SVG Mini-Curve for each food                                       */
/* ------------------------------------------------------------------ */

function FoodCurveSVG({ curve, color }: { curve: { time: number; glucose: number }[]; color: string }) {
  const W = 200;
  const H = 60;
  const PAD = 4;

  if (curve.length < 2) return null;

  const maxGlucose = Math.max(...curve.map((c) => c.glucose), 1);

  const points = curve
    .map((c) => {
      const x = PAD + (c.time / 240) * (W - 2 * PAD);
      const y = H - PAD - (c.glucose / maxGlucose) * (H - 2 * PAD);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  // Area fill
  const firstX = PAD + (curve[0].time / 240) * (W - 2 * PAD);
  const lastX = PAD + (curve[curve.length - 1].time / 240) * (W - 2 * PAD);
  const baseline = H - PAD;
  const areaPoints = `${firstX},${baseline} ${points} ${lastX},${baseline}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
      {/* Target baseline */}
      <line x1={PAD} y1={baseline} x2={W - PAD} y2={baseline} stroke="var(--border-faint)" strokeWidth={1} />
      {/* Time markers */}
      {[0, 60, 120, 180, 240].map((t) => {
        const x = PAD + (t / 240) * (W - 2 * PAD);
        return (
          <text key={t} x={x} y={H} textAnchor="middle" fill="var(--fg-faint)" fontSize="7" fontFamily="var(--font-mono)">
            {t}m
          </text>
        );
      })}
      {/* Area */}
      <polygon points={areaPoints} fill={color} opacity={0.12} />
      {/* Line */}
      <polyline points={points} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Composite curve (all foods combined)                               */
/* ------------------------------------------------------------------ */

function CompositeCurveSVG({ foods }: { foods: MealFood[] }) {
  const W = 480;
  const H = 160;
  const PAD_L = 44;
  const PAD_R = 12;
  const PAD_T = 16;
  const PAD_B = 32;
  const CHART_W = W - PAD_L - PAD_R;
  const CHART_H = H - PAD_T - PAD_B;

  // Generate composite curve
  const timeSlots = 120; // 2min resolution over 4 hours
  const composite: number[] = new Array(timeSlots).fill(0);
  const perFood: { color: string; values: number[] }[] = [];

  let hasData = false;

  foods.forEach((food) => {
    const curve = generateFoodCurve(food, timeSlots);
    const gi = getGIProfile(food.gi_estimate);
    const values: number[] = [];
    curve.forEach((pt, i) => {
      composite[i] += pt.glucose;
      values.push(pt.glucose);
      if (pt.glucose > 0) hasData = true;
    });
    perFood.push({ color: gi.color, values });
  });

  if (!hasData) return null;

  const maxGlucose = Math.max(...composite, 1);

  const xScale = (i: number) => PAD_L + (i / (timeSlots - 1)) * CHART_W;
  const yScale = (v: number) => PAD_T + ((maxGlucose - v) / maxGlucose) * CHART_H;

  // Composite path
  const compositePath = composite
    .map((v, i) => `${i === 0 ? "M" : "L"}${xScale(i).toFixed(1)},${yScale(v).toFixed(1)}`)
    .join(" ");

  // Composite area
  const compositeArea =
    compositePath +
    ` L${xScale(timeSlots - 1).toFixed(1)},${yScale(0).toFixed(1)} L${xScale(0).toFixed(1)},${yScale(0).toFixed(1)} Z`;

  // Peak
  let peakIdx = 0;
  composite.forEach((v, i) => { if (v > composite[peakIdx]) peakIdx = i; });
  const peakTime = Math.round((peakIdx / (timeSlots - 1)) * 240);
  const peakGlucose = Math.round(composite[peakIdx]);

  // X ticks
  const xTicks = [0, 30, 60, 90, 120, 150, 180, 210, 240];

  return (
    <div className="gl-card" style={{ padding: 20 }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
        {/* Y axis gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const val = Math.round(maxGlucose * (1 - frac));
          const y = PAD_T + frac * CHART_H;
          return (
            <g key={`y-${frac}`}>
              <line x1={PAD_L} y1={y} x2={PAD_L + CHART_W} y2={y} stroke="var(--border-faint)" strokeWidth={1} strokeDasharray="3,3" />
              <text x={PAD_L - 6} y={y + 3} textAnchor="end" fill="var(--fg-faint)" fontSize="9" fontFamily="var(--font-mono)">
                {val}
              </text>
            </g>
          );
        })}

        {/* X axis ticks */}
        {xTicks.map((t) => {
          const x = PAD_L + (t / 240) * CHART_W;
          return (
            <g key={`x-${t}`}>
              <line x1={x} y1={PAD_T + CHART_H} x2={x} y2={PAD_T + CHART_H + 4} stroke="var(--border)" strokeWidth={1} />
              <text x={x} y={PAD_T + CHART_H + 16} textAnchor="middle" fill="var(--fg-faint)" fontSize="9" fontFamily="var(--font-mono)">
                {t}m
              </text>
            </g>
          );
        })}

        {/* Individual food curves (faint) */}
        {perFood.map((fc, fi) => {
          const path = fc.values
            .map((v, i) => `${i === 0 ? "M" : "L"}${xScale(i).toFixed(1)},${yScale(v).toFixed(1)}`)
            .join(" ");
          return (
            <path key={fi} d={path} fill="none" stroke={fc.color} strokeWidth={1} opacity={0.3} strokeDasharray="4,2" />
          );
        })}

        {/* Composite area */}
        <path d={compositeArea} fill="var(--teal-500)" opacity={0.1} />

        {/* Composite line */}
        <path d={compositePath} fill="none" stroke="var(--teal-700)" strokeWidth={2.5} strokeLinejoin="round" />

        {/* Peak marker */}
        <circle cx={xScale(peakIdx)} cy={yScale(composite[peakIdx])} r={5} fill="var(--teal-700)" stroke="var(--surface)" strokeWidth={2} />
        <text
          x={xScale(peakIdx)}
          y={yScale(composite[peakIdx]) - 10}
          textAnchor="middle"
          fill="var(--teal-700)"
          fontSize="10"
          fontWeight="700"
          fontFamily="var(--font-sans)"
        >
          +{peakGlucose} mg/dL @ {peakTime}min
        </text>

        {/* Y label */}
        <text x={12} y={H / 2} textAnchor="middle" fill="var(--fg-faint)" fontSize="9" fontFamily="var(--font-mono)" transform={`rotate(-90, 12, ${H / 2})`}>
          mg/dL
        </text>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

export default function FoodDigestionTimeline({ foods, netCarbs, t }: Props) {
  const locale = typeof window !== "undefined"
    ? (localStorage.getItem("gl-lang") || "pt")
    : "pt";
  const isPt = locale === "pt";

  if (!foods || foods.length === 0) return null;

  // Filter foods that have carbs
  const carbFoods = foods.filter((f) => (f.carbs_g || 0) > 0);
  const totalNetCarbs = netCarbs ?? carbFoods.reduce((sum, f) => sum + Math.max(0, (f.carbs_g || 0) - (f.fiber_g || 0)), 0);

  return (
    <div style={{ marginTop: 24 }}>
      {/* Section title */}
      <p className="gl-label" style={{ marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: "1rem" }}>🧬</span>
        {isPt ? "Digestão e Impacto por Alimento" : "Digestion & Impact per Food"}
      </p>

      {/* Composite curve */}
      {carbFoods.length > 1 && (
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: "0.75rem", color: "var(--fg-muted)", marginBottom: 8, fontWeight: 600 }}>
            {isPt ? `Impacto combinado estimado — ${Math.round(totalNetCarbs)}g carboidratos líquidos` : `Estimated combined impact — ${Math.round(totalNetCarbs)}g net carbs`}
          </p>
          <CompositeCurveSVG foods={carbFoods} />
        </div>
      )}

      {/* Per-food breakdown */}
      <div style={{ display: "grid", gap: 12 }}>
        {carbFoods.map((food, i) => {
          const gi = getGIProfile(food.gi_estimate);
          const netC = Math.max(0, (food.carbs_g || 0) - (food.fiber_g || 0));
          const estimatedRise = Math.round(netC * gi.mgPerGram);
          const curve = generateFoodCurve(food);

          return (
            <div
              key={`food-${i}`}
              className="gl-card"
              style={{
                padding: "16px 20px",
                borderLeft: `3px solid ${gi.color}`,
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 16, alignItems: "start" }}>
                {/* Left: Food info */}
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 700, fontSize: "0.9375rem", color: "var(--fg)" }}>
                      {food.name || (isPt ? "Alimento" : "Food")}
                    </span>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: "var(--radius-pill)",
                        background: gi.bgColor,
                        color: gi.color,
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        border: `1px solid ${gi.borderColor}`,
                      }}
                    >
                      {isPt ? gi.labelPt : gi.label}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: "0.8125rem", marginBottom: 8 }}>
                    <span style={{ color: "var(--fg-muted)" }}>
                      {food.portion || (isPt ? "Porção não informada" : "Portion unknown")}
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: 8 }}>
                    <div style={{ padding: "6px 10px", borderRadius: "var(--radius-md)", background: "var(--surface-sunken)" }}>
                      <div style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", marginBottom: 2 }}>
                        {isPt ? "Carboidratos" : "Carbs"}
                      </div>
                      <div style={{ fontWeight: 700, color: "var(--fg)", fontVariantNumeric: "tabular-nums" }}>
                        {Math.round(food.carbs_g || 0)}g
                      </div>
                    </div>
                    <div style={{ padding: "6px 10px", borderRadius: "var(--radius-md)", background: "var(--surface-sunken)" }}>
                      <div style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", marginBottom: 2 }}>
                        {isPt ? "Fibras" : "Fiber"}
                      </div>
                      <div style={{ fontWeight: 700, color: "var(--fg)", fontVariantNumeric: "tabular-nums" }}>
                        {Math.round(food.fiber_g || 0)}g
                      </div>
                    </div>
                    <div style={{ padding: "6px 10px", borderRadius: "var(--radius-md)", background: "var(--surface-sunken)" }}>
                      <div style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", marginBottom: 2 }}>
                        {isPt ? "Carb. Líquidos" : "Net Carbs"}
                      </div>
                      <div style={{ fontWeight: 700, color: gi.color, fontVariantNumeric: "tabular-nums" }}>
                        {Math.round(netC)}g
                      </div>
                    </div>
                    <div style={{ padding: "6px 10px", borderRadius: "var(--radius-md)", background: gi.bgColor }}>
                      <div style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", marginBottom: 2 }}>
                        {isPt ? "Elevação Est." : "Est. Rise"}
                      </div>
                      <div style={{ fontWeight: 700, color: gi.color, fontVariantNumeric: "tabular-nums" }}>
                        +{estimatedRise} <span style={{ fontSize: "0.6875rem", fontWeight: 500 }}>mg/dL</span>
                      </div>
                    </div>
                  </div>

                  {/* Digestion timeline bar */}
                  <div style={{ marginTop: 10, marginBottom: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.6875rem", color: "var(--fg-faint)", marginBottom: 4 }}>
                      <span>{isPt ? "Digestão:" : "Digestion:"}</span>
                      <span style={{ fontWeight: 600, color: gi.color }}>
                        {isPt ? gi.labelPt : gi.label}
                      </span>
                      <span>—</span>
                      <span>
                        {isPt
                          ? `Pico em ~${gi.peakTime}min, absorção total ~${gi.absorptionEnd}min`
                          : `Peak at ~${gi.peakTime}min, full absorption ~${gi.absorptionEnd}min`}
                      </span>
                    </div>
                    {/* Timeline bar */}
                    <div style={{ position: "relative", height: 20, borderRadius: 4, background: "var(--surface-sunken)", overflow: "hidden" }}>
                      {/* Absorption start marker */}
                      <div
                        style={{
                          position: "absolute",
                          left: `${(gi.absorptionStart / 240) * 100}%`,
                          top: 0,
                          bottom: 0,
                          width: 1,
                          background: "var(--border)",
                        }}
                      />
                      {/* Active absorption zone */}
                      <div
                        style={{
                          position: "absolute",
                          left: `${(gi.absorptionStart / 240) * 100}%`,
                          top: 2,
                          bottom: 2,
                          width: `${((gi.peakTime - gi.absorptionStart) / 240) * 100}%`,
                          background: `linear-gradient(90deg, ${gi.color}22, ${gi.color}88)`,
                          borderRadius: 3,
                        }}
                      />
                      {/* Peak marker */}
                      <div
                        style={{
                          position: "absolute",
                          left: `${(gi.peakTime / 240) * 100}%`,
                          top: 0,
                          bottom: 0,
                          width: 2,
                          background: gi.color,
                          borderRadius: 1,
                        }}
                      />
                      {/* Decline zone */}
                      <div
                        style={{
                          position: "absolute",
                          left: `${(gi.peakTime / 240) * 100}%`,
                          top: 2,
                          bottom: 2,
                          width: `${((gi.absorptionEnd - gi.peakTime) / 240) * 100}%`,
                          background: `linear-gradient(90deg, ${gi.color}44, ${gi.color}11)`,
                          borderRadius: 3,
                        }}
                      />
                      {/* Time labels */}
                      <span style={{ position: "absolute", left: 4, top: 3, fontSize: "0.5625rem", color: "var(--fg-faint)", fontFamily: "var(--font-mono)" }}>0m</span>
                      <span style={{ position: "absolute", right: 4, top: 3, fontSize: "0.5625rem", color: "var(--fg-faint)", fontFamily: "var(--font-mono)" }}>4h</span>
                    </div>
                  </div>

                  {/* Description */}
                  <p style={{ fontSize: "0.75rem", color: "var(--fg-muted)", lineHeight: 1.5, marginTop: 6 }}>
                    {isPt ? gi.descriptionPt : gi.descriptionEn}
                  </p>
                </div>

                {/* Right: Mini curve */}
                <div style={{ width: 180, minWidth: 180 }}>
                  <FoodCurveSVG curve={curve} color={gi.color} />
                  <p style={{ fontSize: "0.625rem", color: "var(--fg-faint)", textAlign: "center", marginTop: 4 }}>
                    {isPt ? "Curva estimada de glicose" : "Estimated glucose curve"}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ marginTop: 16, display: "flex", gap: 16, flexWrap: "wrap", fontSize: "0.75rem" }}>
        {Object.values(GI_PROFILES).map((gi) => (
          <div key={gi.label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: gi.color,
                flexShrink: 0,
              }}
            />
            <span style={{ color: "var(--fg-muted)" }}>
              <strong>{isPt ? gi.labelPt : gi.label}</strong> — {isPt ? gi.exampleFoodsPt : gi.exampleFoods}
            </span>
          </div>
        ))}
      </div>

      {/* Disclaimer */}
      <p style={{ marginTop: 12, fontSize: "0.6875rem", color: "var(--fg-faint)", lineHeight: 1.5 }}>
        {isPt
          ? "⚠ Estimativas baseadas no índice glicêmico (IG) de cada alimento. Valores reais podem variar conforme porção, preparo, combinação com outros alimentos e resposta individual. A curva combinada mostra a sobreposição teórica — na prática, as fibras e gorduras retardam a absorção dos carboidratos rápidos."
          : "⚠ Estimates based on glycemic index (GI) of each food. Actual values may vary based on portion, preparation, food combinations, and individual response. The combined curve shows theoretical overlap — in practice, fiber and fat slow the absorption of fast carbs."}
      </p>
    </div>
  );
}
