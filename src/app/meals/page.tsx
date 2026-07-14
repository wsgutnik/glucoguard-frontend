"use client";

import { useEffect, useState, useRef } from "react";
import { useI18n } from "@/i18n/provider";
import { Sidebar } from "@/components/Sidebar";
import { MobileNav } from "@/components/MobileNav";
import { LangSwitcher } from "@/components/LangSwitcher";
import { API, fmtTime } from "@/lib/api";

interface Meal {
  id?: string | number;
  meal_type: string;
  description?: string;
  estimated_carbs?: number | null;
  plate_weight_g?: number | null;
  food_analysis?: string;
  photo_analysis_parsed?: {
    foods?: {
      name?: string;
      portion?: string;
      carbs_g?: number;
      // Text-only (Claude-parsed description) foods carry estimated_carbs_g
      // instead of carbs_g — same shape imessageInbound.js produces.
      estimated_carbs_g?: number;
      fiber_g?: number;
      gi_estimate?: string;
    }[];
    total_carbs?: number;
    total_fiber?: number;
    net_carbs?: number;
    confidence?: string;
    notes?: string;
  } | null;
  glucose_impact?: string;
  photo_url?: string;
  photo_path?: string;
  timestamp: string;
  meal_time?: string;
  created_at?: string;
  notes?: string;
  impact?: {
    glucose_rise: number;
    recovery_time_min: number | null;
    peak_glucose: number | null;
  } | null;
}

function badgeClass(rise: number): string {
  return rise <= 40 ? "gl-impact-good" : rise <= 80 ? "gl-impact-mid" : "gl-impact-bad";
}

function fmtDur(m: number): string {
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m}min`;
}

// Cap how long the meals list shows an "analyzing" spinner. The backend never
// reports a meal as pending past 2h (it either finalizes an analysis or
// returns insufficient_data), but the UI must not depend on that — past this
// window we show a muted "no data" badge instead of spinning forever.
const IMPACT_PENDING_WINDOW_MS = 4 * 60 * 60 * 1000; // 4h

type MealImpactStatus = "has-impact" | "pending" | "no-data" | "unknown";

function mealImpactStatus(meal: Meal): MealImpactStatus {
  if (meal.impact && meal.impact.glucose_rise != null) return "has-impact";
  const ts = mealTimestamp(meal);
  if (!ts) return "unknown";
  const age = Date.now() - new Date(ts).getTime();
  if (age < 0) return "unknown";
  return age < IMPACT_PENDING_WINDOW_MS ? "pending" : "no-data";
}

function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputValueToIso(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

interface UploadState {
  status: "idle" | "uploading" | "analyzing" | "done" | "error";
  mode: "photo" | "text";
  preview?: string;
  analysis?: string;
  glucosePrediction?: string;
  mealType: string;
  plateWeightG: string;
  description: string;
  mealTimeLocal: string;
  mealTimeMin: string;
  mealTimeMax: string;
  error?: string;
}

function defaultUploadState(): UploadState {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  return {
    status: "idle",
    mode: "photo",
    mealType: "lunch",
    plateWeightG: "",
    description: "",
    mealTimeLocal: toLocalInputValue(now),
    mealTimeMin: toLocalInputValue(sevenDaysAgo),
    mealTimeMax: toLocalInputValue(now),
  };
}

const MEAL_ICONS: Record<string, string> = {
  breakfast: "☀",
  lunch: "◐",
  dinner: "☽",
  snack: "◇",
};

const MEAL_TYPE_KEYS: Record<string, string> = {
  breakfast: "breakfast",
  lunch: "lunch",
  dinner: "dinner",
  snack: "snack",
};

function mealPhotoSrc(meal: Meal): string | null {
  const src = meal.photo_url || meal.photo_path;
  if (!src) return null;
  if (src.startsWith("http") || src.startsWith("data:") || src.startsWith("/api/")) return src;
  return `/api/glucacon/photos/${encodeURIComponent(src.split("/").pop() || src)}`;
}

function mealTimestamp(meal: Meal): string {
  return meal.timestamp || meal.meal_time || meal.created_at || "";
}

function mealDescription(meal: Meal): string {
  if (meal.description) return meal.description;
  if (meal.notes) return meal.notes;
  if (meal.photo_analysis_parsed?.notes) return meal.photo_analysis_parsed.notes;

  const foods = meal.photo_analysis_parsed?.foods
    ?.map((food) => food.name)
    .filter(Boolean)
    .slice(0, 4)
    .join(", ");
  return foods || meal.food_analysis || "Meal logged";
}

export default function MealsPage() {
  const { t } = useI18n();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [upload, setUpload] = useState<UploadState>(defaultUploadState());
  const [deletingId, setDeletingId] = useState<string | number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchMeals();
  }, []);

  async function fetchMeals() {
    setLoading(true);
    try {
      const res = await fetch(`${API}/meals`);
      if (res.ok) {
        const data = await res.json();
        setMeals(data.meals || data || []);
      }
    } catch {
      // silently handle
    } finally {
      setLoading(false);
    }
  }

  function openDialog() {
    setUpload(defaultUploadState());
    setShowDialog(true);
  }

  function closeDialog() {
    setShowDialog(false);
    setUpload(defaultUploadState());
  }

  async function deleteMeal(meal: Meal) {
    if (!meal.id || deletingId) return;
    const ok = window.confirm(t("deleteMealConfirm"));
    if (!ok) return;

    setDeletingId(meal.id);
    try {
      const res = await fetch(`${API}/meals/${meal.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setMeals((prev) => prev.filter((item) => item.id !== meal.id));
    } catch {
      alert(t("deleteMealFailed"));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleFileSelect(file: File) {
    const selectedMealType = upload.mealType;
    const selectedMealTimeIso = localInputValueToIso(upload.mealTimeLocal);
    const plateWeight = Number(upload.plateWeightG);
    const plateWeightG = Number.isFinite(plateWeight) && plateWeight > 0 ? plateWeight : null;
    // Create preview
    const reader = new FileReader();
    reader.onload = async (e) => {
      const preview = e.target?.result as string;
      setUpload((prev) => ({ ...prev, status: "uploading", preview }));

      // Upload to API as JSON with base64
      try {
        const base64 = preview.includes(",") ? preview.split(",")[1] : preview;
        const mimeType = file.type || "image/jpeg";

        setUpload((prev) => ({ ...prev, status: "analyzing" }));

        const res = await fetch(`${API}/meals`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image_base64: base64,
            mime_type: mimeType,
            meal_type: selectedMealType,
            meal_time: selectedMealTimeIso,
            analyze_photo: true,
            plate_weight_g: plateWeightG,
          }),
        });

        const result = await res.json().catch(() => ({}));
        if (res.ok) {
          setUpload((prev) => ({
            ...prev,
            status: "done",
            analysis: result.analysis_failed
              ? result.meal?.photo_analysis_parsed?.notes || "Foto salva, mas a análise automática falhou."
              : result.suggestion || result.analysis?.notes || result.food_analysis || result.description || "Analysis complete",
            glucosePrediction: result.predicted_response?.summary || result.glucose_impact || "Impact data will be available after meal",
          }));
          // Refresh meals list
          fetchMeals();
        } else {
          setUpload((prev) => ({ ...prev, status: "error", error: result.error || "Upload failed" }));
        }
      } catch {
        setUpload((prev) => ({ ...prev, status: "error", error: "Network error" }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function submitTextMeal() {
    const description = upload.description.trim();
    if (!description) return;
    const selectedMealTimeIso = localInputValueToIso(upload.mealTimeLocal);

    setUpload((prev) => ({ ...prev, status: "analyzing" }));
    try {
      const res = await fetch(`${API}/meals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          meal_type: upload.mealType,
          meal_time: selectedMealTimeIso,
        }),
      });

      const result = await res.json().catch(() => ({}));
      if (res.ok) {
        // The backend parses free text with Claude and fills in foods/carbs,
        // but a parse failure (or a non-food description) still creates the
        // meal with no analysis — show it gracefully either way.
        const parsedFoods = result.meal?.photo_analysis?.foods;
        const hasAnalysis = Array.isArray(parsedFoods) && parsedFoods.length > 0;
        const carbs = result.meal?.estimated_carbs;

        setUpload((prev) => ({
          ...prev,
          status: "done",
          analysis: hasAnalysis
            ? parsedFoods.map((f: { name?: string }) => f.name).filter(Boolean).join(", ")
            : t("mealSavedNoAnalysis"),
          glucosePrediction: hasAnalysis && carbs != null ? `${Math.round(carbs)} ${t("carbsUnit")}` : undefined,
        }));
        fetchMeals();
      } else {
        setUpload((prev) => ({ ...prev, status: "error", error: result.error || "Upload failed" }));
      }
    } catch {
      setUpload((prev) => ({ ...prev, status: "error", error: "Network error" }));
    }
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      handleFileSelect(file);
    }
  }

  return (
    <div className="gl-page">
      <Sidebar />

      <main className="gl-main" style={{ maxWidth: 1100 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
          <div>
            <h1 style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: "1.75rem", color: "var(--fg)", letterSpacing: "-0.01em" }}>
              {t("mealsTitle")}
            </h1>
            <p style={{ fontSize: "0.8125rem", color: "var(--fg-subtle)", marginTop: 4 }}>{t("mealsSubtitle")}</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="gl-btn gl-btn-primary" onClick={openDialog} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: "1rem" }}>+</span> {t("logMeal")}
            </button>
            <LangSwitcher />
          </div>
        </div>

        {/* Meal List */}
        {loading ? (
          <div style={{ textAlign: "center", padding: 64 }}>
            <div style={{ fontSize: "2rem", marginBottom: 12, animation: "pulse 2s infinite" }}>◌</div>
            <p className="gl-body">{t("loadingData")}</p>
          </div>
        ) : meals.length === 0 ? (
          <div className="gl-card" style={{ padding: 64, textAlign: "center" }}>
            <div style={{ fontSize: "3rem", marginBottom: 16, opacity: 0.4 }}>◉</div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--fg)", marginBottom: 8 }}>{t("noMeals")}</h2>
            <p className="gl-body" style={{ marginBottom: 24 }}>{t("noMealsDesc")}</p>
            <button className="gl-btn gl-btn-primary" onClick={openDialog} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: "1rem" }}>+</span> {t("logMeal")}
            </button>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {meals.map((meal, i) => {
              const icon = MEAL_ICONS[meal.meal_type] || "◇";
              const typeKey = MEAL_TYPE_KEYS[meal.meal_type] || meal.meal_type;
              const photoSrc = mealPhotoSrc(meal);
              const description = mealDescription(meal);
              const foods = meal.photo_analysis_parsed?.foods || [];
              const hasImpact = meal.impact != null && meal.impact.glucose_rise != null;
              const impactStatus = mealImpactStatus(meal);
              const detailHref = meal.id ? `/meals/${meal.id}` : undefined;

              return (
                <a
                  key={meal.id || i}
                  href={detailHref}
                  style={{
                    textDecoration: "none",
                    color: "inherit",
                    cursor: detailHref ? "pointer" : "default",
                  }}
                  onClick={(e) => {
                    // Prevent navigation when clicking delete button
                    if ((e.target as HTMLElement).closest("[data-delete-btn]")) {
                      e.preventDefault();
                    }
                  }}
                >
                <div
                  className="gl-card"
                  style={{
                    padding: "16px 20px",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 16,
                    transition: "all var(--dur-base) var(--ease-out)",
                  }}
                  onMouseEnter={(e) => {
                    if (detailHref) {
                      e.currentTarget.style.borderColor = "var(--primary)";
                      e.currentTarget.style.boxShadow = "var(--shadow-md)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "var(--border)";
                    e.currentTarget.style.boxShadow = "var(--shadow-sm)";
                  }}
                >
                  {/* Photo thumbnail or icon */}
                  {photoSrc ? (
                    <div
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: "var(--radius-md)",
                        overflow: "hidden",
                        flexShrink: 0,
                        background: "var(--surface-sunken)",
                      }}
                    >
                      <img
                        src={photoSrc}
                        alt={description}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: "var(--radius-md)",
                        background: "var(--primary-tint)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "1.5rem",
                        flexShrink: 0,
                      }}
                    >
                      {icon}
                    </div>
                  )}

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 6 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span className="gl-badge" style={{ background: "var(--primary-tint)", color: "var(--primary)" }}>
                          {icon} {t(typeKey)}
                        </span>
                        <span style={{ fontSize: "0.6875rem", color: "var(--fg-faint)", fontFamily: "var(--font-mono)" }}>
                          {fmtTime(mealTimestamp(meal))}
                        </span>
                      </div>
                      <button
                        className="gl-btn"
                        data-delete-btn
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); deleteMeal(meal); }}
                        disabled={!meal.id || deletingId === meal.id}
                        title={t("deleteMeal")}
                        aria-label={t("deleteMeal")}
                        style={{
                          minWidth: 36,
                          height: 32,
                          padding: "0 10px",
                          color: "var(--gluc-low)",
                          borderColor: "var(--gluc-low-tint)",
                          opacity: deletingId === meal.id ? 0.6 : 1,
                        }}
                      >
                        {deletingId === meal.id ? "..." : "×"}
                      </button>
                    </div>
                    <p style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--fg)", marginBottom: 4 }}>
                      {description}
                    </p>
                    <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                      {meal.estimated_carbs != null && (
                        <span style={{ fontSize: "0.8125rem", color: "var(--fg-muted)" }}>
                          <span style={{ fontWeight: 600 }}>{meal.estimated_carbs}</span> {t("carbsUnit")}
                        </span>
                      )}
                      {meal.plate_weight_g != null && (
                        <span style={{ fontSize: "0.8125rem", color: "var(--fg-muted)" }}>
                          <span style={{ fontWeight: 600 }}>{Math.round(Number(meal.plate_weight_g))}g</span> prato
                        </span>
                      )}
                      {meal.glucose_impact && (
                        <span style={{ fontSize: "0.8125rem", color: "var(--fg-muted)" }}>
                          {t("glucoseImpact")}: <span style={{ fontWeight: 600 }}>{meal.glucose_impact}</span>
                        </span>
                      )}
                      {/* Impact badge */}
                      {hasImpact && meal.impact && (
                        <span className={`gl-impact-badge ${badgeClass(meal.impact.glucose_rise)}`}>
                          +{meal.impact.glucose_rise} {t("impactPeakLabel")}
                          {meal.impact.recovery_time_min
                            ? ` · ${t("impactRecoveredIn").replace("{dur}", fmtDur(meal.impact.recovery_time_min))}`
                            : ""}
                        </span>
                      )}
                      {impactStatus === "pending" && (
                        <span
                          className="gl-badge"
                          style={{
                            background: "var(--surface-sunken)",
                            color: "var(--fg-faint)",
                            fontSize: "0.6875rem",
                          }}
                        >
                          <span style={{ animation: "pulse 2s infinite", display: "inline-block" }}>◌</span>{" "}
                          {t("impactAnalyzing")}
                        </span>
                      )}
                      {impactStatus === "no-data" && (
                        <span
                          className="gl-badge"
                          style={{
                            background: "var(--surface-sunken)",
                            color: "var(--fg-faint)",
                            fontSize: "0.6875rem",
                          }}
                        >
                          {t("impactNoData")}
                        </span>
                      )}
                    </div>
                    {foods.length > 0 && (
                      <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
                        {foods.map((food, foodIndex) => (
                          <div
                            key={`${food.name || "food"}-${foodIndex}`}
                            style={{
                              display: "grid",
                              gridTemplateColumns: "minmax(130px, 1.5fr) minmax(110px, 1fr) auto",
                              gap: 12,
                              alignItems: "center",
                              padding: "8px 10px",
                              borderRadius: "var(--radius-md)",
                              background: "var(--surface-sunken)",
                              fontSize: "0.8125rem",
                            }}
                          >
                            <span style={{ fontWeight: 600, color: "var(--fg)" }}>{food.name || t("unknownFood")}</span>
                            <span style={{ color: "var(--fg-muted)" }}>{food.portion || t("portionUnknown")}</span>
                            <span style={{ color: "var(--fg)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                              <strong>{Math.round(Number(food.carbs_g ?? food.estimated_carbs_g ?? 0))}g</strong> {t("carbsShort")}
                            </span>
                          </div>
                        ))}
                        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: "0.75rem", color: "var(--fg-muted)" }}>
                          {meal.photo_analysis_parsed?.total_fiber != null && (
                            <span>{t("fiber")}: {Math.round(Number(meal.photo_analysis_parsed.total_fiber))}g</span>
                          )}
                          {meal.photo_analysis_parsed?.net_carbs != null && (
                            <span>{t("netCarbs")}: {Math.round(Number(meal.photo_analysis_parsed.net_carbs))}g</span>
                          )}
                          {meal.photo_analysis_parsed?.confidence && (
                            <span>{t("confidence")}: {meal.photo_analysis_parsed.confidence}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                </a>
              );
            })}
          </div>
        )}

        {/* Upload Dialog */}
        {showDialog && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(11, 26, 28, 0.5)",
              zIndex: 100,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 24,
            }}
            onClick={(e) => { if (e.target === e.currentTarget) closeDialog(); }}
          >
            <div
              className="gl-card"
              style={{
                width: "100%",
                maxWidth: 520,
                maxHeight: "90vh",
                overflowY: "auto",
                padding: 32,
                position: "relative",
              }}
            >
              {/* Close */}
              <button
                onClick={closeDialog}
                style={{
                  position: "absolute",
                  top: 16,
                  right: 16,
                  background: "none",
                  border: "none",
                  fontSize: "1.25rem",
                  color: "var(--fg-muted)",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>

              <h2 style={{ fontFamily: "var(--font-sans)", fontWeight: 700, fontSize: "1.25rem", color: "var(--fg)", marginBottom: 24 }}>
                {t("logMeal")}
              </h2>

              {/* Meal type selector */}
              <div style={{ marginBottom: 20 }}>
                <p className="gl-label" style={{ marginBottom: 8 }}>{t("selectMealType")}</p>
                <div style={{ display: "flex", gap: 8 }}>
                  {(["breakfast", "lunch", "dinner", "snack"] as const).map((mt) => (
                    <button
                      key={mt}
                      onClick={() => setUpload((prev) => ({ ...prev, mealType: mt }))}
                      className="gl-btn"
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 4,
                        padding: "10px 8px",
                        background: upload.mealType === mt ? "var(--primary-tint)" : undefined,
                        borderColor: upload.mealType === mt ? "var(--primary)" : undefined,
                        color: upload.mealType === mt ? "var(--primary)" : undefined,
                        fontWeight: upload.mealType === mt ? 600 : 400,
                      }}
                    >
                      <span style={{ fontSize: "1.25rem" }}>{MEAL_ICONS[mt]}</span>
                      <span style={{ fontSize: "0.6875rem" }}>{t(mt)}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Meal time picker — allows retro-logging within the last 7 days */}
              {upload.status === "idle" && (
                <div style={{ marginBottom: 20 }}>
                  <label className="gl-label" htmlFor="meal-time" style={{ display: "block", marginBottom: 8 }}>
                    {t("mealTimeLabel")}
                  </label>
                  <input
                    id="meal-time"
                    type="datetime-local"
                    value={upload.mealTimeLocal}
                    min={upload.mealTimeMin}
                    max={upload.mealTimeMax}
                    onChange={(e) => setUpload((prev) => ({ ...prev, mealTimeLocal: e.target.value }))}
                    style={{
                      width: "100%",
                      minHeight: 42,
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      padding: "0 12px",
                      background: "var(--surface)",
                      color: "var(--fg)",
                      fontSize: "0.9375rem",
                    }}
                  />
                </div>
              )}

              {upload.status === "idle" && upload.mode === "photo" && (
                <div style={{ marginBottom: 20 }}>
                  <label className="gl-label" htmlFor="plate-weight-g" style={{ display: "block", marginBottom: 8 }}>
                    Peso total do prato
                  </label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" }}>
                    <input
                      id="plate-weight-g"
                      type="number"
                      inputMode="decimal"
                      min="1"
                      step="1"
                      placeholder="Ex: 420"
                      value={upload.plateWeightG}
                      onChange={(e) => setUpload((prev) => ({ ...prev, plateWeightG: e.target.value }))}
                      style={{
                        width: "100%",
                        minHeight: 42,
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-md)",
                        padding: "0 12px",
                        background: "var(--surface)",
                        color: "var(--fg)",
                        fontSize: "0.9375rem",
                      }}
                    />
                    <span style={{ color: "var(--fg-muted)", fontSize: "0.875rem", minWidth: 24 }}>g</span>
                  </div>
                  <p style={{ marginTop: 6, fontSize: "0.75rem", color: "var(--fg-faint)" }}>
                    A foto identifica os alimentos; o peso escala as porções para chegar num ballpark de carboidratos.
                  </p>
                </div>
              )}

              {/* Photo upload area */}
              {upload.status === "idle" && upload.mode === "photo" && (
                <>
                  <div
                    onDrop={handleDrop}
                    onDragOver={(e) => e.preventDefault()}
                    style={{
                      border: "2px dashed var(--border-strong)",
                      borderRadius: "var(--radius-lg)",
                      padding: 40,
                      textAlign: "center",
                      cursor: "pointer",
                      transition: "all var(--dur-base) var(--ease-out)",
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div style={{ fontSize: "2.5rem", marginBottom: 12, opacity: 0.3 }}>📷</div>
                    <p className="gl-body" style={{ marginBottom: 16 }}>{t("dropPhotoHere")}</p>
                    <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                      <button className="gl-btn gl-btn-primary" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
                        {t("uploadPhoto")}
                      </button>
                      <button className="gl-btn" onClick={(e) => { e.stopPropagation(); cameraInputRef.current?.click(); }}>
                        {t("takePhoto")}
                      </button>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={onFileChange}
                    />
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      style={{ display: "none" }}
                      onChange={onFileChange}
                    />
                  </div>
                  <div style={{ textAlign: "center", marginTop: 16 }}>
                    <button
                      type="button"
                      className="gl-btn"
                      onClick={() => setUpload((prev) => ({ ...prev, mode: "text" }))}
                      style={{ fontSize: "0.8125rem" }}
                    >
                      {t("describeWithoutPhoto")}
                    </button>
                  </div>
                </>
              )}

              {/* Text-only description (no photo) */}
              {upload.status === "idle" && upload.mode === "text" && (
                <div>
                  <label className="gl-label" htmlFor="meal-description" style={{ display: "block", marginBottom: 8 }}>
                    {t("mealDescriptionLabel")}
                  </label>
                  <textarea
                    id="meal-description"
                    value={upload.description}
                    onChange={(e) => setUpload((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder={t("mealDescriptionPlaceholder")}
                    rows={4}
                    style={{
                      width: "100%",
                      border: "1px solid var(--border)",
                      borderRadius: "var(--radius-md)",
                      padding: "10px 12px",
                      background: "var(--surface)",
                      color: "var(--fg)",
                      fontSize: "0.9375rem",
                      fontFamily: "var(--font-sans)",
                      resize: "vertical",
                    }}
                  />
                  <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                    <button
                      className="gl-btn gl-btn-primary"
                      onClick={submitTextMeal}
                      disabled={!upload.description.trim()}
                      style={{ flex: 1, opacity: upload.description.trim() ? 1 : 0.6 }}
                    >
                      {t("logMeal")}
                    </button>
                    <button
                      type="button"
                      className="gl-btn"
                      onClick={() => setUpload((prev) => ({ ...prev, mode: "photo" }))}
                    >
                      {t("usePhotoInstead")}
                    </button>
                  </div>
                </div>
              )}

              {/* Analyzing state */}
              {upload.status === "analyzing" && (
                <div style={{ textAlign: "center", padding: 32 }}>
                  {upload.preview && (
                    <div style={{ marginBottom: 16, borderRadius: "var(--radius-md)", overflow: "hidden", height: 200, background: "var(--surface-sunken)" }}>
                      <img src={upload.preview} alt="Food" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                  )}
                  <div style={{ fontSize: "2rem", marginBottom: 12, animation: "pulse 2s infinite" }}>◌</div>
                  <p className="gl-body">{upload.mode === "photo" ? t("analyzing") : t("analyzingText")}</p>
                </div>
              )}

              {/* Uploading state */}
              {upload.status === "uploading" && (
                <div style={{ textAlign: "center", padding: 32 }}>
                  <div style={{ fontSize: "2rem", marginBottom: 12, animation: "pulse 2s infinite" }}>◌</div>
                  <p className="gl-body">{t("loadingData")}</p>
                </div>
              )}

              {/* Done state */}
              {upload.status === "done" && (
                <div>
                  {upload.preview && (
                    <div style={{ marginBottom: 16, borderRadius: "var(--radius-md)", overflow: "hidden", height: 200, background: "var(--surface-sunken)" }}>
                      <img src={upload.preview} alt="Food" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                  )}

                  <div className="gl-card" style={{ padding: 16, marginBottom: 12, background: "var(--surface-sunken)", border: "none" }}>
                    <p className="gl-label" style={{ marginBottom: 8 }}>{upload.mode === "photo" ? t("photoAnalysis") : t("mealAnalysis")}</p>
                    <p style={{ fontSize: "0.875rem", color: "var(--fg)" }}>{upload.analysis}</p>
                  </div>

                  {upload.glucosePrediction && (
                    <div className="gl-card" style={{ padding: 16, marginBottom: 16, background: "var(--gluc-in-range-tint)", border: "none" }}>
                      <p className="gl-label" style={{ marginBottom: 8 }}>{t("glucosePrediction")}</p>
                      <p style={{ fontSize: "0.875rem", color: "var(--fg)" }}>{upload.glucosePrediction}</p>
                    </div>
                  )}

                  <button className="gl-btn gl-btn-primary" onClick={closeDialog} style={{ width: "100%" }}>
                    {t("closeDialog")}
                  </button>
                </div>
              )}

              {/* Error state */}
              {upload.status === "error" && (
                <div style={{ textAlign: "center", padding: 24 }}>
                  {upload.preview && (
                    <div style={{ marginBottom: 16, borderRadius: "var(--radius-md)", overflow: "hidden", height: 200, background: "var(--surface-sunken)" }}>
                      <img src={upload.preview} alt="Food" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    </div>
                  )}
                  <div style={{ fontSize: "2rem", marginBottom: 12 }}>⚠</div>
                  <p style={{ fontSize: "0.875rem", color: "var(--gluc-low)", marginBottom: 16 }}>{upload.error}</p>
                  <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                    <button
                      className="gl-btn"
                      onClick={() => setUpload((prev) => ({ ...prev, status: "idle", preview: undefined, error: undefined }))}
                    >
                      {upload.mode === "photo" ? t("uploadPhoto") : t("logMeal")}
                    </button>
                    <button className="gl-btn" onClick={closeDialog}>{t("closeDialog")}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <p style={{ textAlign: "center", fontSize: "0.6875rem", color: "var(--fg-faint)", marginTop: 40 }}>
          Glicemia · {t("footerText")} · {new Date().getFullYear()}
        </p>
      </main>
      <MobileNav />
    </div>
  );
}
