import { type PumpStatus, fmtTime, fmtUnits } from "@/lib/api";

// Tandem Mobi user-mode badges. Only sleep/exercise get a badge — any other
// mode (or null) renders no badge at all. The pump-sync service emits the
// gerund forms ("sleeping"/"exercising" — see USER_MODE_LABELS in
// pump-sync/transform.py), so both the short and gerund keys are accepted.
const MODE_BADGES: Record<string, { icon: string; key: string }> = {
  sleep: { icon: "😴", key: "pumpModeSleep" },
  sleeping: { icon: "😴", key: "pumpModeSleep" },
  exercise: { icon: "🏃", key: "pumpModeExercise" },
  exercising: { icon: "🏃", key: "pumpModeExercise" },
};

interface PumpIobCardProps {
  pump: PumpStatus;
  locale: string;
  t: (key: string) => string;
}

// Informational-only IOB (insulin on board) card. Caller must not render
// this at all when `pump` is null (no pump data, or the backend's IOB
// reading is stale > 60min) — this component assumes fresh data.
export function PumpIobCard({ pump, locale, t }: PumpIobCardProps) {
  const modeBadge = pump.user_mode ? MODE_BADGES[pump.user_mode] : null;

  return (
    <div className="gl-card" style={{ padding: 20 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
        <p className="gl-label">{t("pumpIobLabel").toUpperCase()}</p>
        {modeBadge && (
          <span className="gl-badge" style={{ background: "var(--surface-sunken)", color: "var(--fg-muted)" }}>
            {modeBadge.icon} {t(modeBadge.key)}
          </span>
        )}
      </div>

      <p className="gl-stat" style={{ color: "var(--fg)" }}>
        💉 {fmtUnits(pump.iob, locale)}
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontWeight: 500,
            fontSize: "0.6875rem",
            letterSpacing: "0.06em",
            color: "var(--fg-subtle)",
            marginLeft: 4,
          }}
        >
          U
        </span>
      </p>

      {pump.last_bolus && pump.last_bolus.units != null && (
        <p style={{ fontSize: "0.75rem", color: "var(--fg-subtle)", marginTop: 8 }}>
          {t("pumpLastBolusLabel")}: {fmtUnits(pump.last_bolus.units, locale)}u {t("pumpAtLabel")} {fmtTime(pump.last_bolus.at)}
        </p>
      )}

      <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", marginTop: 8, fontStyle: "italic" }}>
        {t("pumpInformativeCaption")}
      </p>
    </div>
  );
}
