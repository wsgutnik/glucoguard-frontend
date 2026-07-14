"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { LangSwitcher } from "@/components/LangSwitcher";
import { ThresholdSection } from "./ThresholdSection";
import { NotificationSection } from "./NotificationSection";
import { GuidanceSection } from "./GuidanceSection";
import { PatientSection } from "./PatientSection";
import { DisplaySection } from "./DisplaySection";
import { DexcomConnection } from "./DexcomConnection";

const API = "/api/glucacon";

export interface Settings {
  thresholds: { urgentLow: number; low: number; high: number; urgentHigh: number };
  notifications: { whatsapp: boolean; urgentOnly: boolean };
  guidanceTemplates: Record<string, string>;
  display: { unit: "mg/dL" | "mmol/L"; timeFormat: "12h" | "24h"; chartRange: number };
  patient: {
    name: string;
    icr_breakfast: string;
    icr_lunch: string;
    icr_dinner: string;
    isf: string;
    target: string;
  };
}

const DEFAULT_SETTINGS: Settings = {
  thresholds: { urgentLow: 55, low: 70, high: 250, urgentHigh: 350 },
  notifications: { whatsapp: true, urgentOnly: false },
  guidanceTemplates: {},
  display: { unit: "mg/dL", timeFormat: "12h", chartRange: 6 },
  patient: { name: "Sarah", icr_breakfast: "", icr_lunch: "", icr_dinner: "", isf: "", target: "100" },
};

const STORAGE_KEY = "glucoguard-settings";

interface RemoteSettings {
  thresholds?: Settings["thresholds"];
  notifications?: Partial<Settings["notifications"]>;
  guidanceTemplates?: Record<string, string>;
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // local display/patient prefs — applied immediately, independent of the fetch,
    // so an offline backend still yields defaults + local prefs
    const stored = localStorage.getItem(STORAGE_KEY);
    let local: Partial<Settings> = {};
    if (stored) {
      try {
        local = JSON.parse(stored);
      } catch {
        // ignore
      }
    }
    setSettings((s) => ({
      ...s,
      ...(local.display ? { display: local.display } : {}),
      ...(local.patient ? { patient: local.patient } : {}),
    }));

    // backend truth for thresholds/notifications/templates
    fetch(`${API}/settings`)
      .then((r) => (r.ok ? (r.json() as Promise<RemoteSettings>) : null))
      .then((remote) => {
        if (!remote) return;
        setSettings((s) => ({
          ...s,
          thresholds: remote.thresholds ?? s.thresholds,
          notifications: { ...s.notifications, ...remote.notifications },
          guidanceTemplates: remote.guidanceTemplates ?? s.guidanceTemplates,
        }));
      })
      .catch(() => {
        /* offline: defaults + local */
      })
      .finally(() => setLoaded(true));
  }, []);

  function updateSettings(partial: Partial<Settings>) {
    setSettings((s) => ({ ...s, ...partial }));
  }

  function updateThresholds(thresholds: Partial<Settings["thresholds"]>) {
    setSettings((s) => ({ ...s, thresholds: { ...s.thresholds, ...thresholds } }));
  }

  function updateNotifications(notifications: Partial<Settings["notifications"]>) {
    setSettings((s) => ({ ...s, notifications: { ...s.notifications, ...notifications } }));
  }

  function updateGuidance(alertType: string, template: string) {
    setSettings((s) => ({ ...s, guidanceTemplates: { ...s.guidanceTemplates, [alertType]: template } }));
  }

  function updateDisplay(display: Partial<Settings["display"]>) {
    setSettings((s) => ({ ...s, display: { ...s.display, ...display } }));
  }

  function updatePatient(patient: Partial<Settings["patient"]>) {
    setSettings((s) => ({ ...s, patient: { ...s.patient, ...patient } }));
  }

  async function save() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ display: settings.display, patient: settings.patient })
    );
    setSaveError(false);
    try {
      const res = await fetch(`${API}/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thresholds: settings.thresholds,
          notifications: { whatsapp: settings.notifications.whatsapp, urgentOnly: settings.notifications.urgentOnly },
          guidanceTemplates: settings.guidanceTemplates,
        }),
      });
      if (!res.ok) {
        setSaveError(true);
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setSaveError(true);
    }
  }

  return {
    settings, saved, saveError, loaded,
    updateSettings, updateThresholds, updateNotifications, updateGuidance, updateDisplay, updatePatient, save,
  };
}

async function handleLogout() {
  try {
    await fetch(`${API}/auth/logout`, { method: "POST" });
  } finally {
    window.location.reload();
  }
}

export default function SettingsPage() {
  const { locale } = useI18n();
  const hook = useSettings();
  const l = getLabels(locale);

  return (
    <div className="gl-page">
      <Sidebar />
      <main className="gl-main">
        {/* Header */}
        <div className="gl-page-header">
          <div>
            <h1 className="gl-page-title">{l.title}</h1>
            <p className="gl-page-subtitle">{l.subtitle}</p>
          </div>
          <LangSwitcher />
        </div>

        {/* Dexcom Connection */}
        <DexcomConnection />

        {/* Sections */}
        <ThresholdSection
          thresholds={hook.settings.thresholds}
          onUpdate={hook.updateThresholds}
          labels={l}
        />

        <NotificationSection
          notifications={hook.settings.notifications}
          onUpdate={hook.updateNotifications}
          labels={l}
        />

        <GuidanceSection
          templates={hook.settings.guidanceTemplates}
          onUpdate={hook.updateGuidance}
          labels={l}
        />

        <PatientSection
          patient={hook.settings.patient}
          onUpdate={hook.updatePatient}
          labels={l}
        />

        <DisplaySection
          display={hook.settings.display}
          onUpdate={hook.updateDisplay}
          labels={l}
        />

        {/* Save */}
        <div className="gl-save-bar" style={{ gap: 12, alignItems: "center" }}>
          {hook.saveError && (
            <span
              role="alert"
              style={{ color: "var(--gluc-urgent-low)", fontSize: "0.875rem", fontWeight: 500 }}
            >
              {l.saveError}
            </span>
          )}
          <button
            onClick={hook.save}
            className={`gl-btn gl-btn-save ${hook.saved ? "gl-btn-saved" : ""}`}
          >
            {hook.saved ? `✓ ${l.saved}` : l.save}
          </button>
        </div>

        {/* Logout */}
        <div style={{ textAlign: "center", marginTop: 8 }}>
          <button
            onClick={handleLogout}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              color: "var(--fg-faint)",
              fontSize: "0.8125rem",
              cursor: "pointer",
              textDecoration: "underline",
            }}
          >
            {locale === "pt" ? "Sair" : "Logout"}
          </button>
        </div>
      </main>
      <MobileNav />
    </div>
  );
}

/* ── Labels ──────────────────────────────────────────────── */

export interface SettingsLabels {
  title: string;
  subtitle: string;
  thresholds: string;
  urgentLow: string;
  low: string;
  high: string;
  urgentHigh: string;
  presets: string;
  standard: string;
  tight: string;
  relaxed: string;
  notifications: string;
  whatsapp: string;
  urgentOnly: string;
  guidance: string;
  guidanceHint: string;
  rapidRise: string;
  rapidDrop: string;
  missedBolus: string;
  display: string;
  unit: string;
  timeFormat: string;
  chartRange: string;
  patient: string;
  name: string;
  icrBreakfast: string;
  icrLunch: string;
  icrDinner: string;
  isf: string;
  target: string;
  save: string;
  saved: string;
  saveError: string;
  disclaimer: string;
  dexcomConnection: string;
  connected: string;
  disconnected: string;
  reconnect: string;
  lastSync: string;
  tokenExpires: string;
}

function getLabels(locale: string): SettingsLabels {
  const labels: Record<string, SettingsLabels> = {
    en: {
      title: "Settings",
      subtitle: "Configure thresholds, notifications, and display",
      thresholds: "GLUCOSE THRESHOLDS",
      urgentLow: "Urgent Low",
      low: "Low",
      high: "High",
      urgentHigh: "Urgent High",
      presets: "Presets",
      standard: "Standard",
      tight: "Tight Control",
      relaxed: "Relaxed",
      notifications: "NOTIFICATIONS",
      whatsapp: "WhatsApp alerts",
      urgentOnly: "Urgent alerts only",
      guidance: "SARAH'S GUIDANCE MESSAGES",
      guidanceHint: "Placeholders: {value} = glucose, {trend} = direction, {mealRef} = probable meal cause, {iob} = insulin on board (informational only, no dosing advice), {mealLabel} = meal description",
      rapidRise: "Rapid Rise",
      rapidDrop: "Rapid Drop",
      missedBolus: "Missed bolus",
      display: "DISPLAY",
      unit: "Glucose unit",
      timeFormat: "Time format",
      chartRange: "Default chart range (hours)",
      patient: "PATIENT INFO",
      name: "Name",
      icrBreakfast: "ICR Breakfast",
      icrLunch: "ICR Lunch",
      icrDinner: "ICR Dinner",
      isf: "ISF (Insulin Sensitivity Factor)",
      target: "Target glucose",
      save: "Save Settings",
      saved: "Saved!",
      saveError: "Save failed — try again",
      disclaimer: "ICR and ISF values are for educational reference only. Always consult your endocrinologist.",
      dexcomConnection: "DEXCOM CONNECTION",
      connected: "Connected",
      disconnected: "Disconnected",
      reconnect: "Reconnect",
      lastSync: "Last sync",
      tokenExpires: "Token expires",
    },
    pt: {
      title: "Configurações",
      subtitle: "Configure limites, notificações e exibição",
      thresholds: "LIMITES DE GLICOSE",
      urgentLow: "Baixa Urgente",
      low: "Baixa",
      high: "Alta",
      urgentHigh: "Alta Urgente",
      presets: "Predefinidos",
      standard: "Padrão",
      tight: "Controle Rígido",
      relaxed: "Relaxado",
      notifications: "NOTIFICAÇÕES",
      whatsapp: "Alertas WhatsApp",
      urgentOnly: "Apenas alertas urgentes",
      guidance: "MENSAGENS DE ORIENTAÇÃO PRA SARAH",
      guidanceHint: "Curingas: {value} = glicose, {trend} = tendência, {mealRef} = provável causa (refeição), {iob} = insulina ativa (só informativo, sem orientação de dose), {mealLabel} = descrição da refeição",
      rapidRise: "Subida Rápida",
      rapidDrop: "Queda Rápida",
      missedBolus: "Bolus não detectado",
      display: "EXIBIÇÃO",
      unit: "Unidade de glicose",
      timeFormat: "Formato de hora",
      chartRange: "Período padrão do gráfico (horas)",
      patient: "INFO DO PACIENTE",
      name: "Nome",
      icrBreakfast: "ICR Café da manhã",
      icrLunch: "ICR Almoço",
      icrDinner: "ICR Jantar",
      isf: "ISF (Fator de Sensibilidade)",
      target: "Glicose alvo",
      save: "Salvar",
      saved: "Salvo!",
      saveError: "Erro ao salvar — tente novamente",
      disclaimer: "Valores de ICR e ISF são apenas referência educacional. Sempre consulte seu endocrinologista.",
      dexcomConnection: "CONEXÃO DEXCOM",
      connected: "Conectado",
      disconnected: "Desconectado",
      reconnect: "Reconectar",
      lastSync: "Última sincronização",
      tokenExpires: "Token expira em",
    },
  };
  return labels[locale] || labels.en;
}
