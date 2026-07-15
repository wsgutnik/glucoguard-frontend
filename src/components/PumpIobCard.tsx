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

// Always-on, informational-only IOB (insulin on board) card. The caller
// renders this whenever `pump` is non-null — the backend only reports
// `pump: null` when there is no pump bolus history at all (see
// companion/glucacon/index.js dashboard route). `iob` is a continuously
// computed linear-decay estimate over the bolus history, so it is always
// present here (can legitimately be 0.0u) and is never gated on staleness:
// `sync_stale` only adds a subtle caption below, because insulin keeps
// decaying whether or not the pump-sync job has reported recently. Older
// backend responses may omit `iob_basis`/`dia_min`/`pump_synced_at`/
// `sync_stale` entirely — all optional on PumpStatus — so this never crashes
// on a stale/older payload shape.
export function PumpIobCard({ pump, locale, t }: PumpIobCardProps) {
  const modeBadge = pump.user_mode ? MODE_BADGES[pump.user_mode] : null;
  const iob = pump.iob ?? 0;
  const title = t("pumpIobTitle").replace("{value}", fmtUnits(iob, locale));

  return (
    <div className="gl-card" style={{ padding: 20 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
        <p style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--fg)", margin: 0, lineHeight: 1.3 }}>
          {title}
        </p>
        {modeBadge && (
          <span
            className="gl-badge"
            style={{ background: "var(--surface-sunken)", color: "var(--fg-muted)", flexShrink: 0 }}
          >
            {modeBadge.icon} {t(modeBadge.key)}
          </span>
        )}
      </div>

      {pump.last_bolus && pump.last_bolus.units != null && (
        <p style={{ fontSize: "0.75rem", color: "var(--fg-subtle)", marginTop: 8 }}>
          {t("pumpLastBolusLabel")}: {fmtUnits(pump.last_bolus.units, locale)}u {t("pumpAtLabel")} {fmtTime(pump.last_bolus.at)}
        </p>
      )}

      {pump.sync_stale && (
        <p style={{ fontSize: "0.6875rem", color: "var(--fg-subtle)", marginTop: 6 }}>
          ⚠️ {t("pumpSyncStaleNote")}
        </p>
      )}

      <p style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", marginTop: 8, fontStyle: "italic" }}>
        {t("pumpInformativeCaption")}
      </p>
    </div>
  );
}
