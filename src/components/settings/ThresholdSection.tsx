"use client";

import { type SettingsLabels } from "./SettingsClient";

interface Props {
  thresholds: { urgentLow: number; low: number; high: number; urgentHigh: number };
  onUpdate: (t: Partial<{ urgentLow: number; low: number; high: number; urgentHigh: number }>) => void;
  labels: SettingsLabels;
}

const PRESETS = {
  standard: { urgentLow: 55, low: 70, high: 180, urgentHigh: 250 },
  tight: { urgentLow: 55, low: 70, high: 140, urgentHigh: 200 },
  relaxed: { urgentLow: 54, low: 65, high: 200, urgentHigh: 300 },
};

const THRESHOLD_KEYS = ["urgentLow", "low", "high", "urgentHigh"] as const;

const THRESHOLD_COLORS: Record<string, string> = {
  urgentLow: "var(--gluc-urgent-low)",
  low: "var(--gluc-low)",
  high: "var(--gluc-high)",
  urgentHigh: "var(--gluc-very-high)",
};

export function ThresholdSection({ thresholds, onUpdate, labels }: Props) {
  return (
    <section className="gl-section">
      <h2 className="gl-section-title">{labels.thresholds}</h2>

      {/* Visual bar */}
      <div className="gl-threshold-bar">
        {THRESHOLD_KEYS.map((key, i) => (
          <div
            key={key}
            className="gl-threshold-segment"
            style={{
              background: THRESHOLD_COLORS[key],
              opacity: 0.15,
              flex: i === 2 ? 3 : 1,
            }}
          />
        ))}
      </div>

      {/* Inputs */}
      <div className="gl-threshold-grid">
        {THRESHOLD_KEYS.map((key) => (
          <div key={key} className="gl-field">
            <label className="gl-field-label">
              <span
                className="gl-field-dot"
                style={{ background: THRESHOLD_COLORS[key] }}
              />
              {labels[key]}
            </label>
            <div className="gl-field-input-row">
              <input
                type="number"
                value={thresholds[key]}
                onChange={(e) => onUpdate({ [key]: Number(e.target.value) })}
                className="gl-input gl-input-sm"
              />
              <span className="gl-field-unit">mg/dL</span>
            </div>
          </div>
        ))}
      </div>

      {/* Presets */}
      <div className="gl-presets">
        <span className="gl-presets-label">{labels.presets}:</span>
        {(["standard", "tight", "relaxed"] as const).map((p) => (
          <button
            key={p}
            onClick={() => onUpdate(PRESETS[p])}
            className="gl-btn gl-btn-compact"
          >
            {labels[p]}
          </button>
        ))}
      </div>
    </section>
  );
}
