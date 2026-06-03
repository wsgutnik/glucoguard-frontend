"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { LangSwitcher } from "@/components/LangSwitcher";

const GLUCOSE_PRESETS = {
  standard: { urgentLow: 55, low: 70, high: 180, urgentHigh: 250 },
  tight: { urgentLow: 55, low: 70, high: 140, urgentHigh: 200 },
  relaxed: { urgentLow: 54, low: 65, high: 200, urgentHigh: 300 },
};

export default function SettingsPage() {
  const { locale } = useI18n();
  const [settings, setSettings] = useState({
    thresholds: { ...GLUCOSE_PRESETS.standard },
    notifications: {
      whatsapp: true,
      urgentOnly: false,
      cooldownMinutes: 15,
    },
    display: {
      unit: "mg/dL" as "mg/dL" | "mmol/L",
      timeFormat: "12h" as "12h" | "24h",
      chartRange: 6,
    },
    patient: {
      name: "Sarah",
      icr_breakfast: "",
      icr_lunch: "",
      icr_dinner: "",
      isf: "",
      target: "100",
    },
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("glucoguard-settings");
    if (stored) {
      try { setSettings(JSON.parse(stored)); } catch {}
    }
  }, []);

  function save() {
    localStorage.setItem("glucoguard-settings", JSON.stringify(settings));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function applyPreset(preset: keyof typeof GLUCOSE_PRESETS) {
    setSettings(s => ({ ...s, thresholds: { ...GLUCOSE_PRESETS[preset] } }));
  }

  const labels = {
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
      cooldown: "Cooldown (minutes)",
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
      disclaimer: "ICR and ISF values are for educational reference only. Always consult your endocrinologist.",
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
      cooldown: "Intervalo entre alertas (min)",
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
      disclaimer: "Valores de ICR e ISF são apenas referência educacional. Sempre consulte seu endocrinologista.",
    },
  };
  const l = labels[locale] || labels.en;

  return (
    <div className="flex min-h-screen bg-[#f0f4f3]">
      <Sidebar />
      <main className="flex-1 p-8 max-w-4xl">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{l.title}</h1>
            <p className="text-gray-500 mt-1">{l.subtitle}</p>
          </div>
          <LangSwitcher />
        </div>

        {/* Thresholds */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-xs font-bold tracking-widest text-gray-500 mb-4">{l.thresholds}</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            {(["urgentLow", "low", "high", "urgentHigh"] as const).map((key) => (
              <div key={key}>
                <label className="text-sm text-gray-600 block mb-1">{l[key]}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={settings.thresholds[key]}
                    onChange={(e) => setSettings(s => ({ ...s, thresholds: { ...s.thresholds, [key]: Number(e.target.value) } }))}
                    className="w-24 px-3 py-2 rounded-lg border border-gray-200 text-lg font-bold"
                  />
                  <span className="text-xs text-gray-400">mg/dL</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <span className="text-xs text-gray-500 self-center mr-2">{l.presets}:</span>
            {(["standard", "tight", "relaxed"] as const).map((p) => (
              <button key={p} onClick={() => applyPreset(p)} className="px-3 py-1 text-xs rounded-full border border-gray-200 hover:bg-teal-50 hover:border-teal-300 transition">
                {l[p]}
              </button>
            ))}
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-xs font-bold tracking-widest text-gray-500 mb-4">{l.notifications}</h2>
          <div className="space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={settings.notifications.whatsapp} onChange={(e) => setSettings(s => ({ ...s, notifications: { ...s.notifications, whatsapp: e.target.checked } }))} className="w-4 h-4 accent-teal-600" />
              <span className="text-sm">{l.whatsapp}</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={settings.notifications.urgentOnly} onChange={(e) => setSettings(s => ({ ...s, notifications: { ...s.notifications, urgentOnly: e.target.checked } }))} className="w-4 h-4 accent-teal-600" />
              <span className="text-sm">{l.urgentOnly}</span>
            </label>
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.cooldown}</label>
              <input type="number" value={settings.notifications.cooldownMinutes} onChange={(e) => setSettings(s => ({ ...s, notifications: { ...s.notifications, cooldownMinutes: Number(e.target.value) } }))} className="w-24 px-3 py-2 rounded-lg border border-gray-200" />
            </div>
          </div>
        </div>

        {/* Patient Info */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-xs font-bold tracking-widest text-gray-500 mb-4">{l.patient}</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.name}</label>
              <input type="text" value={settings.patient.name} onChange={(e) => setSettings(s => ({ ...s, patient: { ...s.patient, name: e.target.value } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200" />
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.target}</label>
              <input type="number" value={settings.patient.target} onChange={(e) => setSettings(s => ({ ...s, patient: { ...s.patient, target: e.target.value } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200" />
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.isf}</label>
              <input type="text" value={settings.patient.isf} onChange={(e) => setSettings(s => ({ ...s, patient: { ...s.patient, isf: e.target.value } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200" placeholder="e.g. 50" />
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.icrBreakfast}</label>
              <input type="text" value={settings.patient.icr_breakfast} onChange={(e) => setSettings(s => ({ ...s, patient: { ...s.patient, icr_breakfast: e.target.value } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200" placeholder="e.g. 1:10" />
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.icrLunch}</label>
              <input type="text" value={settings.patient.icr_lunch} onChange={(e) => setSettings(s => ({ ...s, patient: { ...s.patient, icr_lunch: e.target.value } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200" placeholder="e.g. 1:12" />
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.icrDinner}</label>
              <input type="text" value={settings.patient.icr_dinner} onChange={(e) => setSettings(s => ({ ...s, patient: { ...s.patient, icr_dinner: e.target.value } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200" placeholder="e.g. 1:8" />
            </div>
          </div>
          <p className="text-xs text-amber-600 italic">{l.disclaimer}</p>
        </div>

        {/* Display */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-xs font-bold tracking-widest text-gray-500 mb-4">{l.display}</h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.unit}</label>
              <select value={settings.display.unit} onChange={(e) => setSettings(s => ({ ...s, display: { ...s.display, unit: e.target.value as "mg/dL" | "mmol/L" } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200">
                <option value="mg/dL">mg/dL</option>
                <option value="mmol/L">mmol/L</option>
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.timeFormat}</label>
              <select value={settings.display.timeFormat} onChange={(e) => setSettings(s => ({ ...s, display: { ...s.display, timeFormat: e.target.value as "12h" | "24h" } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200">
                <option value="12h">12h (AM/PM)</option>
                <option value="24h">24h</option>
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-600 block mb-1">{l.chartRange}</label>
              <select value={settings.display.chartRange} onChange={(e) => setSettings(s => ({ ...s, display: { ...s.display, chartRange: Number(e.target.value) } }))} className="w-full px-3 py-2 rounded-lg border border-gray-200">
                <option value={3}>3h</option>
                <option value={6}>6h</option>
                <option value={12}>12h</option>
                <option value={24}>24h</option>
              </select>
            </div>
          </div>
        </div>

        {/* Save */}
        <button onClick={save} className="bg-teal-700 text-white px-8 py-3 rounded-xl font-semibold hover:bg-teal-800 transition">
          {saved ? `✓ ${l.saved}` : l.save}
        </button>
      </main>
    </div>
  );
}
