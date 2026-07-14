"use client";

import { type SettingsLabels } from "./SettingsClient";

interface Props {
  display: { unit: "mg/dL" | "mmol/L"; timeFormat: "12h" | "24h"; chartRange: number };
  onUpdate: (d: Partial<Props["display"]>) => void;
  labels: SettingsLabels;
}

export function DisplaySection({ display, onUpdate, labels }: Props) {
  return (
    <section className="gl-section">
      <h2 className="gl-section-title">{labels.display}</h2>
      <div className="gl-display-grid">
        <div className="gl-field">
          <label className="gl-field-label">{labels.unit}</label>
          <select
            value={display.unit}
            onChange={(e) => onUpdate({ unit: e.target.value as "mg/dL" | "mmol/L" })}
            className="gl-input"
          >
            <option value="mg/dL">mg/dL</option>
            <option value="mmol/L">mmol/L</option>
          </select>
        </div>
        <div className="gl-field">
          <label className="gl-field-label">{labels.timeFormat}</label>
          <select
            value={display.timeFormat}
            onChange={(e) => onUpdate({ timeFormat: e.target.value as "12h" | "24h" })}
            className="gl-input"
          >
            <option value="12h">12h (AM/PM)</option>
            <option value="24h">24h</option>
          </select>
        </div>
        <div className="gl-field">
          <label className="gl-field-label">{labels.chartRange}</label>
          <select
            value={display.chartRange}
            onChange={(e) => onUpdate({ chartRange: Number(e.target.value) })}
            className="gl-input"
          >
            <option value={3}>3h</option>
            <option value={6}>6h</option>
            <option value={12}>12h</option>
            <option value={24}>24h</option>
          </select>
        </div>
      </div>
    </section>
  );
}
