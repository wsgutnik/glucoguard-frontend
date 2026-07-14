"use client";

import { type SettingsLabels } from "./SettingsClient";

interface Props {
  patient: {
    name: string;
    icr_breakfast: string;
    icr_lunch: string;
    icr_dinner: string;
    isf: string;
    target: string;
  };
  onUpdate: (p: Partial<Props["patient"]>) => void;
  labels: SettingsLabels;
}

export function PatientSection({ patient, onUpdate, labels }: Props) {
  return (
    <section className="gl-section">
      <h2 className="gl-section-title">{labels.patient}</h2>

      <div className="gl-patient-grid">
        <div className="gl-field">
          <label className="gl-field-label">{labels.name}</label>
          <input
            type="text"
            value={patient.name}
            onChange={(e) => onUpdate({ name: e.target.value })}
            className="gl-input"
          />
        </div>
        <div className="gl-field">
          <label className="gl-field-label">{labels.target}</label>
          <div className="gl-field-input-row">
            <input
              type="number"
              value={patient.target}
              onChange={(e) => onUpdate({ target: e.target.value })}
              className="gl-input"
            />
            <span className="gl-field-unit">mg/dL</span>
          </div>
        </div>
        <div className="gl-field">
          <label className="gl-field-label">{labels.isf}</label>
          <input
            type="text"
            value={patient.isf}
            onChange={(e) => onUpdate({ isf: e.target.value })}
            className="gl-input"
            placeholder="e.g. 50"
          />
        </div>
      </div>

      {/* ICR row */}
      <div className="gl-icr-grid">
        <div className="gl-field">
          <label className="gl-field-label">🌅 {labels.icrBreakfast}</label>
          <input
            type="text"
            value={patient.icr_breakfast}
            onChange={(e) => onUpdate({ icr_breakfast: e.target.value })}
            className="gl-input"
            placeholder="1:10"
          />
        </div>
        <div className="gl-field">
          <label className="gl-field-label">☀️ {labels.icrLunch}</label>
          <input
            type="text"
            value={patient.icr_lunch}
            onChange={(e) => onUpdate({ icr_lunch: e.target.value })}
            className="gl-input"
            placeholder="1:12"
          />
        </div>
        <div className="gl-field">
          <label className="gl-field-label">🌙 {labels.icrDinner}</label>
          <input
            type="text"
            value={patient.icr_dinner}
            onChange={(e) => onUpdate({ icr_dinner: e.target.value })}
            className="gl-input"
            placeholder="1:8"
          />
        </div>
      </div>

      <p className="gl-disclaimer">{labels.disclaimer}</p>
    </section>
  );
}
