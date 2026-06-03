---
name: glicemia-design
description: Use this skill to generate well-branded interfaces and assets for Glicemia, a continuous glucose monitoring (CGM) dashboard for Dexcom G7 data, either for production or throwaway prototypes/mocks/etc. Contains essential design guidelines, colors, type, fonts, assets, and UI kit components for prototyping.
user-invocable: true
---

Read the `README.md` file within this skill, and explore the other available files.

If creating visual artifacts (slides, mocks, throwaway prototypes, etc), copy assets out and create static HTML files for the user to view. If working on production code, you can copy assets and read the rules here to become an expert in designing with this brand.

If the user invokes this skill without any other guidance, ask them what they want to build or design, ask some questions, and act as an expert designer who outputs HTML artifacts _or_ production code, depending on the need.

## Quick map
- `README.md` — brand context, content & visual foundations, iconography. **Start here.**
- `colors_and_type.css` — all design tokens (color, type, spacing, radius, elevation, motion) + `@font-face` for Gilroy and semantic type classes. Import this in every artifact.
- `fonts/` — Gilroy (brand sans, self-hosted). IBM Plex Mono comes from Google Fonts CDN.
- `assets/` — typographic wordmark (placeholder logo).
- `preview/` — token specimen cards.
- `ui_kits/dashboard/` — the web dashboard (core product). React + Babel; reusable components.
- `ui_kits/mobile/` — the companion mobile app (iOS frame).

## Non-negotiables when designing for Glicemia
- **Glucose status colors are sacred** — red (low), green (in range), amber (high), orange (very high), dark red (urgent low). Use them ONLY for data/state, never decoratively. Derive zones via `GL.zoneOf(mg)` / `GL.ZONE` (see `ui_kits/*/data.jsx`).
- **Brand color is petrol teal** (`--primary`) — used for interactive elements, never for glucose state.
- **Numbers are tabular** (`font-variant-numeric: tabular-nums`) wherever values update.
- **Voice is calm, clinical, pt-BR.** Sentence case; UPPERCASE only for mono micro-labels. No emoji.
- **Icons:** Lucide, 1.75px stroke. **The signature motif** is the pale-green target band (70–180 mg/dL) behind glucose traces.
