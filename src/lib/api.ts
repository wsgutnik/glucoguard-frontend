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

export interface Dashboard {
  latest_reading: LatestReading | null;
  recent_readings: Reading[];
  today_stats: Stats | null;
  recent_meals: unknown[];
  connection: {
    connected: boolean;
    expires_at: string;
  };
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
