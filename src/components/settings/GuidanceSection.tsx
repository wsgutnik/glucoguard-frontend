"use client";

import { type SettingsLabels } from "./SettingsClient";

interface Props {
  templates: Record<string, string>;
  onUpdate: (type: string, tpl: string) => void;
  labels: SettingsLabels;
}

const ALERT_TYPES = ["LOW", "URGENT_LOW", "HIGH", "URGENT_HIGH", "RAPID_RISE", "RAPID_DROP", "MISSED_BOLUS"] as const;

const ALERT_LABEL_KEYS: Record<(typeof ALERT_TYPES)[number], keyof SettingsLabels> = {
  LOW: "low",
  URGENT_LOW: "urgentLow",
  HIGH: "high",
  URGENT_HIGH: "urgentHigh",
  RAPID_RISE: "rapidRise",
  RAPID_DROP: "rapidDrop",
  MISSED_BOLUS: "missedBolus",
};

export function GuidanceSection({ templates, onUpdate, labels }: Props) {
  return (
    <section className="gl-section">
      <h2 className="gl-section-title">{labels.guidance}</h2>
      <p className="gl-disclaimer">{labels.guidanceHint}</p>

      <div className="gl-toggles">
        {ALERT_TYPES.map((type) => (
          <div key={type} className="gl-field">
            <label className="gl-field-label">{labels[ALERT_LABEL_KEYS[type]]}</label>
            <textarea
              value={templates[type] ?? ""}
              onChange={(e) => onUpdate(type, e.target.value)}
              className="gl-input"
              rows={3}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
