"use client";

import { type SettingsLabels } from "./SettingsClient";

interface Props {
  notifications: { whatsapp: boolean; urgentOnly: boolean; cooldownMinutes: number };
  onUpdate: (n: Partial<{ whatsapp: boolean; urgentOnly: boolean; cooldownMinutes: number }>) => void;
  labels: SettingsLabels;
}

export function NotificationSection({ notifications, onUpdate, labels }: Props) {
  return (
    <section className="gl-section">
      <h2 className="gl-section-title">{labels.notifications}</h2>
      <div className="gl-toggles">
        <label className="gl-toggle-row">
          <div className="gl-toggle-info">
            <span className="gl-toggle-label">WhatsApp</span>
            <span className="gl-toggle-desc">{labels.whatsapp}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifications.whatsapp}
            onClick={() => onUpdate({ whatsapp: !notifications.whatsapp })}
            className={`gl-switch ${notifications.whatsapp ? "gl-switch-on" : ""}`}
          >
            <span className="gl-switch-thumb" />
          </button>
        </label>

        <label className="gl-toggle-row">
          <div className="gl-toggle-info">
            <span className="gl-toggle-label">🔔</span>
            <span className="gl-toggle-desc">{labels.urgentOnly}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifications.urgentOnly}
            onClick={() => onUpdate({ urgentOnly: !notifications.urgentOnly })}
            className={`gl-switch ${notifications.urgentOnly ? "gl-switch-on" : ""}`}
          >
            <span className="gl-switch-thumb" />
          </button>
        </label>

        <div className="gl-field">
          <label className="gl-field-label">{labels.cooldown}</label>
          <div className="gl-field-input-row">
            <input
              type="number"
              value={notifications.cooldownMinutes}
              onChange={(e) => onUpdate({ cooldownMinutes: Number(e.target.value) })}
              className="gl-input gl-input-sm"
            />
            <span className="gl-field-unit">min</span>
          </div>
        </div>
      </div>
    </section>
  );
}
