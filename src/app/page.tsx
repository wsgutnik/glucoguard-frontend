const API = "/api/glucacon";

interface Reading {
  value: number;
  trend: string;
  trend_arrow: string;
  trend_label: string;
  time: string;
  level: string;
}

interface Stats {
  readings_count: number;
  average: number;
  min: number;
  max: number;
  time_in_range_pct: string;
  estimated_a1c?: string;
  gmi?: string;
}

interface Dashboard {
  latest_reading: {
    value: number;
    trend: string;
    trend_arrow: string;
    trend_label: string;
    level: string;
    display_time: string;
  } | null;
  recent_readings: Reading[];
  today_stats: Stats | null;
  connection: {
    connected: boolean;
    expires_at: string;
  };
}

function trendEmoji(trend: string): string {
  const map: Record<string, string> = {
    doubleUp: "⬆️⬆️", singleUp: "⬆️", fortyFiveUp: "↗️",
    flat: "➡️", fortyFiveDown: "↘️", singleDown: "⬇️", doubleDown: "⬇️⬇️",
  };
  return map[trend] || "—";
}

function glucoseColor(value: number): string {
  if (value < 55) return "text-red-500";
  if (value < 70) return "text-orange-400";
  if (value > 250) return "text-red-500";
  if (value > 180) return "text-yellow-400";
  return "text-green-400";
}

function levelBadge(level: string): string {
  const map: Record<string, { bg: string; text: string }> = {
    urgent_low: { bg: "bg-red-500/20", text: "text-red-400" },
    low: { bg: "bg-orange-500/20", text: "text-orange-400" },
    in_range: { bg: "bg-green-500/20", text: "text-green-400" },
    high: { bg: "bg-yellow-500/20", text: "text-yellow-400" },
    urgent_high: { bg: "bg-red-500/20", text: "text-red-400" },
  };
  const s = map[level] || { bg: "bg-gray-500/20", text: "text-gray-400" };
  return `${s.bg} ${s.text}`;
}

function fmtTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles"
    });
  } catch { return iso; }
}

function sparkline(readings: Reading[]): string {
  if (!readings.length) return "";
  const vals = readings.map(r => r.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const w = 200, h = 40;
  const points = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(" ");
  return `<svg viewBox="0 0 ${w} ${h}" class="w-full h-10"><polyline points="${points}" fill="none" stroke="#4ade80" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

async function getDashboard(): Promise<Dashboard | null> {
  try {
    const base = process.env.NEXT_PUBLIC_API_URL
      ? `${process.env.NEXT_PUBLIC_API_URL}/api/glucacon`
      : API;
    const res = await fetch(`${base}/dashboard`, { cache: "no-store" });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export default async function DashboardPage() {
  const data = await getDashboard();

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold mb-2">Unable to connect</h1>
          <p className="text-gray-400">Check if the companion service is running.</p>
        </div>
      </div>
    );
  }

  const { latest_reading, recent_readings, today_stats, connection } = data;

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            🩸 GlucoGuard
          </h1>
          <p className="text-gray-500 text-sm">Sarah&apos;s CGM Dashboard</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${connection.connected ? "bg-green-500" : "bg-red-500"}`} />
          <span className="text-xs text-gray-500">
            {connection.connected ? "Connected" : "Disconnected"}
          </span>
        </div>
      </div>

      {/* Current Reading */}
      {latest_reading && (
        <div className="bg-gray-900 rounded-2xl p-6 mb-6 border border-gray-800">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Current Glucose</p>
              <div className="flex items-baseline gap-3">
                <span className={`text-6xl font-bold ${glucoseColor(latest_reading.value)}`}>
                  {latest_reading.value}
                </span>
                <span className="text-xl text-gray-500">mg/dL</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-3xl mb-1">{latest_reading.trend_arrow}</div>
              <span className={`text-xs px-2 py-1 rounded-full ${levelBadge(latest_reading.level)}`}>
                {latest_reading.trend_label}
              </span>
            </div>
          </div>
          <p className="text-xs text-gray-600 mt-3">
            Last updated: {fmtTime(latest_reading.display_time)}
          </p>
        </div>
      )}

      {/* Sparkline */}
      {recent_readings.length > 1 && (
        <div className="bg-gray-900 rounded-2xl p-4 mb-6 border border-gray-800">
          <p className="text-xs text-gray-500 mb-2">Recent Trend</p>
          <div dangerouslySetInnerHTML={{ __html: sparkline(recent_readings) }} />
          <div className="flex justify-between text-xs text-gray-600 mt-1">
            <span>{fmtTime(recent_readings[0].time)}</span>
            <span>{fmtTime(recent_readings[recent_readings.length - 1].time)}</span>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      {today_stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <StatCard label="Average" value={`${today_stats.average}`} unit="mg/dL" />
          <StatCard label="Min / Max" value={`${today_stats.min} / ${today_stats.max}`} />
          <StatCard label="Time in Range" value={today_stats.time_in_range_pct} unit="%" />
          <StatCard label="Readings" value={`${today_stats.readings_count}`} />
        </div>
      )}

      {/* Recent Readings Table */}
      {recent_readings.length > 0 && (
        <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
          <p className="text-sm text-gray-500 mb-3">Recent Readings</p>
          <div className="space-y-1 max-h-64 overflow-y-auto">
            {recent_readings.slice().reverse().map((r, i) => (
              <div key={i} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-gray-800/50 text-sm">
                <span className="text-gray-500 w-16">{fmtTime(r.time)}</span>
                <span className={`font-mono font-semibold ${glucoseColor(r.value)}`}>
                  {r.value}
                </span>
                <span className="text-xs">{r.trend_arrow}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <p className="text-center text-xs text-gray-700 mt-8">
        GlucoGuard • Dexcom G7 • {new Date().getFullYear()}
      </p>
    </div>
  );
}

function StatCard({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="bg-gray-900 rounded-xl p-4 border border-gray-800">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-xl font-bold">
        {value}
        {unit && <span className="text-sm text-gray-500 ml-1">{unit}</span>}
      </p>
    </div>
  );
}
