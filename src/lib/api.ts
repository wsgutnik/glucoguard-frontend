export const API = "/api/glucacon";

export interface Reading {
  value: number;
  trend: string;
  trend_arrow: string;
  trend_label: string;
  time: string;
  level: string;
}

export interface LatestReading {
  value: number;
  trend: string;
  trend_arrow: string;
  trend_label: string;
  level: string;
  display_time: string;
  system_time: string;
  unit: string;
}

export interface Stats {
  readings_count: number;
  average: number;
  min: number;
  max: number;
  time_in_range_pct: string;
  estimated_a1c?: string;
  gmi?: string;
  std_dev?: number;
  cv?: number;
}

export interface PumpLastBolus {
  // Null when the bolus row has neither delivered_units nor requested_units
  // recorded (backend: dashboard route falls back requested_units -> null).
  units: number | null;
  at: string;
}

// Tandem Mobi pump snapshot — informational only, no dosing advice. `iob` is
// a continuously computed linear-decay estimate over the bolus history (see
// companion/glucacon/iob.js), always present (can be 0.0) whenever `pump`
// itself is non-null. `pump` is null ONLY when there are zero pump boluses
// ever recorded — never hidden merely for staleness. `sync_stale` flags that
// the pump-sync job hasn't reported in a while (pump_synced_at is old); it's
// a subtle caption, not a reason to hide the IOB number, since insulin keeps
// decaying regardless of sync freshness. Older backend responses may omit
// `iob_basis`/`dia_min`/`pump_synced_at`/`sync_stale` entirely — all optional
// so the card still renders without crashing.
// A bolus inside the dashboard's 6h window, used to mark insulin delivery
// against the glucose curve on the sparkline. Display/correlation only.
export interface Bolus6h {
  at: string;
  units: number;
}

export interface PumpStatus {
  iob: number;
  recent_boluses?: Bolus6h[];
  iob_basis?: string;
  dia_min?: number;
  user_mode: string | null;
  last_bolus: PumpLastBolus | null;
  pump_synced_at?: string | null;
  sync_stale?: boolean;
}

// A single row from pump_boluses, as returned by GET /pump/boluses.
export interface Bolus {
  id: number;
  pump_serial: string;
  seq_num: number;
  bolus_id: number | null;
  requested_units: number | null;
  delivered_units: number | null;
  carbs_g: number | null;
  bg_entered: number | null;
  iob_at_bolus: number | null;
  is_correction: number;
  is_automatic: number;
  started_at: string;
  completed_at: string | null;
}

export interface Dashboard {
  latest_reading: LatestReading | null;
  recent_readings: Reading[];
  today_stats: Stats | null;
  recent_meals: unknown[];
  connection: {
    connected: boolean;
    expires_at: string;
  };
  pump: PumpStatus | null;
}

export function glucoseColor(value: number): string {
  if (value < 55) return "var(--gluc-urgent-low)";
  if (value < 70) return "var(--gluc-low)";
  if (value > 250) return "var(--gluc-very-high)";
  if (value > 180) return "var(--gluc-high)";
  return "var(--gluc-in-range)";
}

export function glucoseClass(value: number): string {
  if (value < 55) return "gluc-urgent-low";
  if (value < 70) return "gluc-low";
  if (value > 250) return "gluc-very-high";
  if (value > 180) return "gluc-high";
  return "gluc-in-range";
}

export function glucoseLevelBg(level: string): string {
  const map: Record<string, string> = {
    urgent_low: "var(--gluc-urgent-low-tint)",
    low: "var(--gluc-low-tint)",
    in_range: "var(--gluc-in-range-tint)",
    high: "var(--gluc-high-tint)",
    very_high: "var(--gluc-very-high-tint)",
  };
  return map[level] || "var(--slate-100)";
}

export function glucoseLevelColor(level: string): string {
  const map: Record<string, string> = {
    urgent_low: "var(--gluc-urgent-low)",
    low: "var(--gluc-low)",
    in_range: "var(--gluc-in-range)",
    high: "var(--gluc-high)",
    very_high: "var(--gluc-very-high)",
  };
  return map[level] || "var(--fg-muted)";
}

export function trendArrow(trend: string): string {
  const map: Record<string, string> = {
    doubleUp: "↑↑", singleUp: "↑", fortyFiveUp: "↗",
    flat: "→", fortyFiveDown: "↘", singleDown: "↓", doubleDown: "↓↓",
    notComputable: "—", rateOutOfRange: "—",
  };
  return map[trend] || "—";
}

// SQLite datetime('now', '+N minutes') returns "YYYY-MM-DD HH:MM:SS" in UTC
// with no timezone suffix. new Date() would treat that as local time, so
// normalize to an ISO string with a trailing "Z" before formatting.
export function toUtcIso(ts: string): string {
  if (!ts) return ts;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(ts)) {
    return ts.replace(" ", "T") + "Z";
  }
  return ts;
}

export function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles",
    });
  } catch { return iso; }
}

export function fmtTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "2-digit", minute: "2-digit", timeZone: "America/Los_Angeles", hour12: false,
    });
  } catch { return iso; }
}

// 1-decimal insulin-unit formatting, locale-aware (pt-BR uses a comma
// decimal separator — "2,5", en-US uses a period — "2.5"). Pass the
// I18nProvider's `locale` ("pt" | "en").
export function fmtUnits(value: number, locale: string): string {
  return value.toLocaleString(locale === "pt" ? "pt-BR" : "en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}
