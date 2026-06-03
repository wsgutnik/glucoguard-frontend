import { type Reading } from "@/lib/api";

interface SparklineProps {
  readings: Reading[];
}

export function SparklineChart({ readings }: SparklineProps) {
  if (readings.length < 2) return null;

  const vals = readings.map((r) => r.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;

  const W = 600;
  const H = 120;
  const PAD = 4;

  // Target band: 70-180 mapped to Y
  const bandTop = H - PAD - ((180 - min) / range) * (H - PAD * 2);
  const bandBot = H - PAD - ((70 - min) / range) * (H - PAD * 2);

  const points = vals
    .map((v, i) => {
      const x = PAD + (i / (vals.length - 1)) * (W - PAD * 2);
      const y = H - PAD - ((v - min) / range) * (H - PAD * 2);
      return `${x},${y}`;
    })
    .join(" ");

  // Color each segment by value
  const pathD = vals
    .map((v, i) => {
      const x = PAD + (i / (vals.length - 1)) * (W - PAD * 2);
      const y = H - PAD - ((v - min) / range) * (H - PAD * 2);
      return (i === 0 ? "M" : "L") + `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="gl-card" style={{ padding: 20 }}>
      <p className="gl-label" style={{ marginBottom: 12 }}>
        {/* Label is contextual from parent */}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
        {/* Target band */}
        <rect
          x={PAD}
          y={Math.max(PAD, bandTop)}
          width={W - PAD * 2}
          height={Math.min(H - PAD * 2, bandBot - bandTop)}
          fill="var(--gluc-in-range-band)"
          rx={4}
        />

        {/* Line */}
        <path
          d={pathD}
          fill="none"
          stroke="var(--teal-700)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Current point */}
        {(() => {
          const lastV = vals[vals.length - 1];
          const lastX = W - PAD;
          const lastY = H - PAD - ((lastV - min) / range) * (H - PAD * 2);
          let color = "var(--gluc-in-range)";
          if (lastV < 70) color = "var(--gluc-low)";
          else if (lastV > 180) color = "var(--gluc-high)";
          return (
            <>
              <circle cx={lastX} cy={lastY} r={5} fill={color} />
              <circle cx={lastX} cy={lastY} r={9} fill={color} opacity={0.2} />
            </>
          );
        })()}
      </svg>
    </div>
  );
}
