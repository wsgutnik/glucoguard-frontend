export const dictionaries = {
  en: {
    // Nav
    dashboard: "Dashboard",
    reports: "Reports",
    alerts: "Alerts",
    devices: "Devices",
    settings: "Settings",

    // Hero
    currentGlucose: "Current glucose",
    lastUpdated: "Last updated",

    // Trend
    risingVeryFast: "Rising very fast",
    risingFast: "Rising fast",
    rising: "Rising",
    stable: "Stable",
    falling: "Falling",
    fallingFast: "Falling fast",
    fallingVeryFast: "Falling very fast",

    // Zones
    urgentLow: "Urgent low",
    low: "Low",
    inRange: "In range",
    high: "High",
    veryHigh: "Very high",

    // Stats
    average: "Average",
    minMax: "Min / Max",
    timeInRange: "Time in range",
    readings: "Readings",
    estimatedA1c: "Est. A1C",
    gmi: "GMI",
    todayStats: "Today",

    // Recent
    recentReadings: "Recent readings",
    noReadings: "No readings available",

    // Dashboard
    unableToConnect: "Unable to connect",
    checkCompanion: "Check if the companion service is running.",
    connected: "Connected",
    disconnected: "Disconnected",

    // Time
    last7days: "Last 7 days",
    last14days: "Last 14 days",
    last30days: "Last 30 days",
    today: "Today",

    // Language
    language: "Language",

    // Footer
    footerText: "Continuous glucose monitoring dashboard",
  },
  pt: {
    dashboard: "Painel",
    reports: "Relatórios",
    alerts: "Alertas",
    devices: "Dispositivos",
    settings: "Configurações",

    currentGlucose: "Glicemia atual",
    lastUpdated: "Atualizado",

    risingVeryFast: "Subindo muito rápido",
    risingFast: "Subindo rápido",
    rising: "Subindo",
    stable: "Estável",
    falling: "Caindo",
    fallingFast: "Caindo rápido",
    fallingVeryFast: "Caindo muito rápido",

    urgentLow: "Muito baixa",
    low: "Baixa",
    inRange: "No alvo",
    high: "Alta",
    veryHigh: "Muito alta",

    average: "Média",
    minMax: "Mín / Máx",
    timeInRange: "Tempo no alvo",
    readings: "Leituras",
    estimatedA1c: "A1C est.",
    gmi: "GMI",
    todayStats: "Hoje",

    recentReadings: "Leituras recentes",
    noReadings: "Nenhuma leitura disponível",

    unableToConnect: "Não foi possível conectar",
    checkCompanion: "Verifique se o serviço companion está rodando.",
    connected: "Conectado",
    disconnected: "Desconectado",

    last7days: "Últimos 7 dias",
    last14days: "Últimos 14 dias",
    last30days: "Últimos 30 dias",
    today: "Hoje",

    language: "Idioma",

    footerText: "Monitoramento contínuo de glicemia",
  },
} as const;

export type Locale = keyof typeof dictionaries;
export type DictKey = keyof typeof dictionaries.en;
