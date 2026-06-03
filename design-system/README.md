# Glicemia — Design System

**Glicemia** is a continuous glucose monitoring (CGM) dashboard that visualizes **Dexcom G7** sensor data for people living with diabetes and the clinicians who support them. It turns the raw stream of glucose readings into a calm, legible instrument panel: the current reading at a glance, time-in-range, daily patterns (AGP), trends, and alerts.

- **Product type:** Web dashboard + mobile companion app
- **Stack:** Next.js 15 (App Router) · Tailwind CSS
- **Data source:** Dexcom G7 CGM (readings every 5 min, mg/dL)
- **Locale:** Brazilian Portuguese (pt-BR). Units: **mg/dL**.

---

## ⚠️ Provenance — read this first

This design system was **designed from scratch**. No source materials were provided with the project: there was **no codebase, no Figma file, no logo, no screenshots, and no brand guide**. Everything here — the name treatment, color system, typography, components — is an original, cohesive proposal built around the product description ("Glicemia monitor dashboard for Dexcom G7 CGM data").

**What this means for you:**
- Treat this as a **starting point**, not a recreation of an existing brand. It is internally consistent and production-minded, but it has not been validated against a real Glicemia brand because none was supplied.
- **Fonts:** **Gilroy** is the brand sans, **self-hosted** from `fonts/` (the user supplied the files). **IBM Plex Mono** is loaded from Google Fonts CDN (no file supplied — CDN delivery is fine).
- **Icons** use **Lucide** (see ICONOGRAPHY). Swap if you adopt a different set.
- If you have *any* real assets (a logo, an existing screen, a palette), share them and I'll re-anchor the whole system to match.

---

## CONTENT FUNDAMENTALS

The product speaks **Brazilian Portuguese**, in a voice that is **clear, calm, and clinically trustworthy** — never alarmist, never cutesy. This is health software people check many times a day; the tone is that of a competent, reassuring care partner.

**Voice principles**
- **Calm over urgent.** Even alerts are factual: *"Glicemia baixa — 62 mg/dL"*, not *"⚠️ PERIGO!!"*. Color and a small icon carry urgency; words stay measured.
- **Plain clinical language.** Use the words people with diabetes actually use: *glicemia, no alvo, tempo no alvo, média, tendência, hipo, hiper*. Avoid jargon the patient wouldn't recognize, but don't dumb down real metrics (GMI, CV%).
- **You-form, respectful.** Address the user as **você** ("Sua glicemia está no alvo"). Warm but not familiar.
- **Numbers lead.** Copy supports the data, not the other way around. A panel says **"124"** big, with *"mg/dL · estável"* small beneath it.

**Casing & punctuation**
- **Sentence case** for everything — headings, buttons, menu items. *"Tempo no alvo"*, not *"Tempo No Alvo"*.
- **UPPERCASE only** for the mono micro-labels (units, axis ticks, kicker labels): `MÉDIA · 14 DIAS`, `MG/DL`. These are set in IBM Plex Mono with wide tracking.
- Use the middle dot **·** as a soft separator in meta lines: *"Hoje · 06:42 · estável"*.
- Numbers use pt-BR formatting where natural (comma decimal for percentages: *"68,4%"*), but glucose values are whole integers in mg/dL.

**Vocabulary (canonical pt-BR terms)**

| English | Glicemia term |
|---|---|
| Dashboard / overview | Painel |
| Current glucose | Glicemia atual |
| Time in range | Tempo no alvo |
| In range / Low / High | No alvo / Baixa / Alta |
| Very high / Very low | Muito alta / Muito baixa |
| Average | Média |
| Trend | Tendência (subindo, estável, caindo) |
| Reports | Relatórios |
| Alerts | Alertas |
| Devices / Sensor | Dispositivos / Sensor |
| Settings | Configurações |
| Last 7/14/30 days | Últimos 7/14/30 dias |
| Glucose variability | Variabilidade (CV%) |
| GMI (est. A1c) | GMI (estimativa de A1c) |

**Emoji:** Not used. The interface communicates state through color, iconography (Lucide), and the trend arrow — never emoji.

---

## VISUAL FOUNDATIONS

The aesthetic is **"calm instrument panel."** A medical-grade dashboard that feels precise and quiet — closer to a well-made watch face or aircraft instrument than a consumer fitness app. White cards float on a soft cool-slate canvas; data is the brightest thing on screen.

### Color
- **Canvas** is a soft cool slate (`--bg #F0F4F5`), **cards** are pure white. The contrast is gentle — no stark black-on-white.
- **Brand** is a deep **petrol teal** (`--primary #0F6B65`). It's deliberately *not* green, red, or amber, so it never competes with the glucose status colors that carry clinical meaning.
- **Glucose status hues are sacred** and reserved for data: red (`--gluc-low`), green (`--gluc-in-range`), amber (`--gluc-high`), orange (`--gluc-very-high`), dark red (`--gluc-urgent-low`). Never use these decoratively. Each has a matching pale **tint** for chart bands and badge backgrounds.
- Text is a near-black slate (`--fg #12282B`) with a muted (`--fg-muted`) and subtle (`--fg-subtle`) step down for hierarchy.

### Typography
- **Gilroy** is the workhorse — UI, body, headings, and the big glucose numerals. A geometric sans with a confident, modern character. Available cuts are mapped: Light `300`, Regular `400`, Medium `500–600`, ExtraBold `700` (titles), Heavy `800–900` (big numerals). Tabular numerals are enforced wherever values update.
- **IBM Plex Mono** is the instrument voice — units, axis ticks, timestamps, and uppercase kicker labels. It signals "measured data" and gives the dashboard its technical character.
- **Tabular numerals everywhere** numbers update (`font-variant-numeric: tabular-nums`) so digits don't jitter as readings refresh.
- Display numbers are heavy (800) with tight tracking; body is regular (400); labels are mono medium (500) with wide tracking.

### Spacing & layout
- **4px base grid.** Card padding is typically 20–24px; dashboard gutters 24px.
- Dashboard is a **fixed left sidebar (240px) + fluid content** with a max content width around 1280px. Cards arrange on a 12-col implicit grid via CSS grid + `gap`.
- Generous whitespace; the hero glucose reading gets the most breathing room on the page.

### Backgrounds & texture
- Mostly **flat** — solid surfaces, no photography in the app shell.
- The **one signature texture** is the glucose chart's **target-range band**: a pale green horizontal strip (`--gluc-in-range-band`) behind the trace marking 70–180 mg/dL. This is the visual motif of the brand.
- No gradients in UI chrome. A single subtle vertical gradient is permitted *inside* the hero glucose ring/sparkline fill (status color → transparent). No purple/blue hero gradients ever.

### Corners, borders, elevation
- **Radii:** cards `14px`, buttons/badges `10px`, inputs `6px`, pills `999px`.
- **Borders** are 1px in `--border` (soft slate). Cards use a border *and* a soft shadow together for a crisp-but-soft edge.
- **Shadows** are low, soft, and layered (`--shadow-sm`/`md`/`lg`) — diffuse, never hard. Tooltips and popovers use `--shadow-lg`.

### Motion
- **Quiet and quick.** `--dur-base 200ms` with `--ease-out`. Fades and small translates (4–8px). No bounces, no springy overshoot.
- The **live reading** updates with a soft crossfade; the trend dot has a gentle 2s pulse when fresh. Charts draw their trace left-to-right on first load only.
- Respect `prefers-reduced-motion`.

### States
- **Hover:** buttons darken one step (`--primary` → `--primary-hover`); ghost/list items get a `--surface-sunken` fill.
- **Press:** darken a further step (`--primary-active`); no scale-down on buttons (medical UI stays still), but tappable mobile rows may use a brief `0.98` scale.
- **Focus:** a 3px `--focus-ring` (teal at 45% alpha) outside the element. Always visible for accessibility.
- **Disabled:** `--fg-faint` text, no shadow, `cursor: not-allowed`.

### Imagery
- The app shell is **typographic + data-driven** — no stock photos. Marketing surfaces (if built) may use warm, real photography of everyday life (cooking, exercise, family) with a slightly warm grade — never sterile clinical stock.

---

## ICONOGRAPHY

- **Icon set:** [**Lucide**](https://lucide.dev) — 1.75px stroke, rounded caps/joins, 24px grid. Its quiet, even line weight matches the calm-instrument aesthetic and reads clearly at small sizes. Loaded via CDN (`lucide@latest`) in the kits; documented here as the canonical set. **Substitution flag:** Lucide is a stand-in chosen for fit, not a confirmed brand decision — swap freely.
- **Sizing:** 16px inline with text, 20px in nav and buttons, 24px for feature/empty-state icons. Stroke stays 1.75px; color inherits `currentColor`.
- **Status iconography:** glucose state is shown primarily by **color + the trend arrow** (↑ ↗ → ↘ ↓), not by swapping icons. A small filled dot in the status color accompanies labels in dense lists.
- **No emoji. No unicode-glyph icons** (except the trend arrows, which are a deliberate, consistent set). No PNG icons — everything is inline SVG via Lucide so it scales and recolors cleanly.
- **Logo / wordmark:** there is no supplied logo. The system uses a **typographic wordmark** — "Glicemia" set in Hanken Grotesk ExtraBold with a small status-dot motif — as a placeholder. See `assets/`. Replace with a real logo when available.

---

## Index / manifest

Root files:
- **`README.md`** — this file. Context, content & visual foundations, iconography.
- **`colors_and_type.css`** — all design tokens (color, type, spacing, radius, elevation, motion) as CSS custom properties + semantic type classes. Import this everywhere.
- **`SKILL.md`** — Agent-Skills-compatible entry point for using this system.
- **`assets/`** — logo/wordmark and any brand marks.
- **`fonts/`** — Gilroy (brand sans), self-hosted. Wired via `@font-face` in `colors_and_type.css`.
- **`preview/`** — small HTML specimen cards that populate the Design System tab.
- **`ui_kits/`** — high-fidelity, interactive recreations of the products:
  - **`ui_kits/dashboard/`** — the web dashboard (core product): sidebar, glucose hero, time-in-range, AGP chart, stats, alerts, reports.
  - **`ui_kits/mobile/`** — the mobile companion app: live glucose screen, day view, alerts.

Each UI kit has its own `README.md`, an `index.html` demo, and small reusable `.jsx` components.

---

*Designed from scratch. Share any real Glicemia assets and I'll re-anchor everything to match.*
