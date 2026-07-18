import { type Reading, type Bolus6h } from "@/lib/api";

interface SparklineProps {
  readings: Reading[];
  /** Boluses in the same window, for visual insulin/glucose correlation. */
  boluses?: Bolus6h[];
}

const TARGET_LOW = 70;
const TARGET_HIGH = 180;

export function SparklineChart({ readings, boluses = [] }: SparklineProps) {
  if (readings.length < 2) return null;

  const vals = readings.map((r) => r.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;

  const W = 600;
  const H = 120;
  const PAD = 4;

  const yFor = (v: number) => H - PAD - ((v - min) / range) * (H - PAD * 2);

  // Target band, clipped in VALUE space first.
  //
  // Previously the 70-180 band was mapped straight to Y and then clamped with
  // Math.max/Math.min on the pixel values. When every reading sat outside the
  // band the mapped rect landed fully off-canvas, but those clamps happily
  // rewrote it back into a full-height rect — so 6h of sustained hypoglycemia
  // (all readings 50-60) rendered as a flat line inside a full-card GREEN
  // "in range" band. Clip against the visible value range instead, and draw
  // nothing when the band doesn't overlap it at all.
  const bandLowV = Math.max(TARGET_LOW, min);
  const bandHighV = Math.min(TARGET_HIGH, max);
  const bandVisible = bandHighV > bandLowV;
  const bandY = yFor(bandHighV);
  const bandH = yFor(bandLowV) - bandY;

  // X is positioned by TIME, not array index, so bolus markers line up with
  // the reading they actually coincide with (readings are unevenly spaced
  // whenever the poller misses a cycle).
  const times = readings.map((r) => Date.parse(r.time));
  const timesUsable =
    times.every((t) => Number.isFinite(t)) && times[times.length - 1] > times[0];
  const t0 = times[0];
  const tN = times[times.length - 1];
  const tSpan = tN - t0 || 1;

  const xForIndex = (i: number) => PAD + (i / (vals.length - 1)) * (W - PAD * 2);
  const xForTime = (t: number) => PAD + ((t - t0) / tSpan) * (W - PAD * 2);
  const xAt = (i: number) => (timesUsable ? xForTime(times[i]) : xForIndex(i));

  const pathD = vals
    .map((v, i) => (i === 0 ? "M" : "L") + `${xAt(i)},${yFor(v)}`)
    .join(" ");

  // Only boluses inside the plotted window, and only when times are trustworthy.
  const markers = timesUsable
    ? boluses
        .map((b) => ({ units: b.units, t: Date.parse(b.at) }))
        .filter((b) => Number.isFinite(b.t) && b.t >= t0 && b.t <= tN)
    : [];

  const lastV = vals[vals.length - 1];
  const lastX = xAt(vals.length - 1);
  const lastY = yFor(lastV);
  let lastColor = "var(--gluc-in-range)";
  if (lastV < TARGET_LOW) lastColor = "var(--gluc-low)";
  else if (lastV > TARGET_HIGH) lastColor = "var(--gluc-high)";

  return (
    <div className="gl-card" style={{ padding: 20 }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
        {/* Target band — omitted entirely when 70-180 is off-screen */}
        {bandVisible && (
          <rect
            x={PAD}
            y={bandY}
            width={W - PAD * 2}
            height={bandH}
            fill="var(--gluc-in-range-band)"
            rx={4}
          />
        )}

        {/* Bolus markers: vertical tick + units, for eyeballing whether a
            bolus lines up with the drop/stabilization that follows it.
            Informational only — no dosing logic. */}
        {markers.map((b, i) => {
          const x = xForTime(b.t);
          return (
            <g key={`bolus-${i}`}>
              <line
                x1={x}
                y1={PAD}
                x2={x}
                y2={H - PAD}
                stroke="var(--gluc-bolus, #7c6cf0)"
                strokeWidth={1.5}
                strokeDasharray="3 3"
                opacity={0.75}
              />
              <text
                x={x + 3}
                y={PAD + 10}
                fontSize={9}
                fill="var(--gluc-bolus, #7c6cf0)"
                opacity={0.9}
              >
                {`💉${Number(b.units.toFixed(2))}u`}
              </text>
            </g>
          );
        })}

        <path
          d={pathD}
          fill="none"
          stroke="var(--teal-700)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Current point */}
        <circle cx={lastX} cy={lastY} r={5} fill={lastColor} />
        <circle cx={lastX} cy={lastY} r={9} fill={lastColor} opacity={0.2} />
      </svg>
    </div>
  );
}
