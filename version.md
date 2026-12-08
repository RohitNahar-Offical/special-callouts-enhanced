# Special Callouts Enhanced 2.1.0 — Release Notes & Changelog

## 🚀 Version 2.1.0 Release

Version 2.1.0 introduces **brand-new unified Studio modals** for both Single and Multi-Callout authoring, a **curated suite of modern presets**, a **redesigned 4-tab Bento Settings UI**, and full per-box preset persistence.

---

## ✨ Brand-New Studio Modals (Single & Multi-Callout)

### 1. Unified Special Callout Studio
- **Single Callout Studio**: Opens with **Obsidian Glass** as the sleek default aesthetic, complete with live preview, Bento cards for Icon & Typography, Borders & Layout, Colors & Glow, and the Gradient Studio.
- **Multi-Callout Dashboard Studio**: Interactive drag-and-merge grid matrix paired with per-box Studio editing and a seamless **Layout / Preset** toggle.
- **Settings Integration**: Creating or editing Multi-Callout layout presets from Settings now opens the exact same **Special Callout Studio** modal instead of a stripped-down preset dialog.

### 2. Full Multi-Callout Preset Persistence
- Saving a Multi-Callout layout preset now persists **every box's** colors, linear/radial gradients, neon glows, icons, fonts, font sizes, border styles/widths/radii, alignment flags, list columns, types, titles, and content (`CustomLayout.boxes`).
- Command Palette layout commands now emit the full saved box metadata and content.

---

## 🎨 Curated Modern Presets (Single, Gradient & Multi-Callout)

Replaced all legacy presets with a cohesive, color-harmonized collection showcasing every Studio capability:

- **8 Single-Callout Starter Presets**: `Nordic Slate`, `Obsidian Glass`, `Swiss Editorial`, `Sage Botanical`, `Amber Warmth`, `Cyan Telemetry`, `Rose Quartz` (`radial-gradient`), and `Cobalt Blueprint`.
- **8 Gradient Studio Presets**: `Dusk Iris`, `Midnight Teal`, `Solaris`, `Nordic Mist`, `Aurora`, `Sakura Veil`, `Espresso Gold`, and `Prismatic`.
- **4 Multi-Callout Dashboard Layouts**: `Editorial Bento` (2×2), `Studio Workspace` (3×3), `Telemetry Trio` (1×3), and `Minimalist Quad` (2×2) — available in the Studio gallery and via **Starter Layouts** in Settings.

---

## ⚙️ Redesigned Bento Settings & Fixes

- **4-Tab Bento Settings**: Consolidated into *Presets & Palettes* (`Single Styles`, `Multi-Callout Layouts`, `Color Palette`), *Standard Callouts* (2-column live-tinted cards), *Defaults & Commands*, and *Syntax Guide* (collapsible sections).
- **Hex Color Picker**: Added a two-way synced native color picker swatch next to the hex input in *Custom Named Colors*.
- **Updated Syntax Guide**: Documented both leading `(meta) Title` and trailing `Title (meta)` metadata placement.
- **Engine & Cache**: Upgraded `transparentBgCache` and `neonCache` to true LRU eviction and verified popout-safe `.instanceOf(HTMLElement)` checks.

---

## 🧪 Quality & Test Coverage
- **133 Automated Unit Tests across 37 Suites** passing with 100% success rate (`npm test`).
- **0 ESLint Errors** (`eslint-plugin-obsidianmd` `recommended`) and clean `tsc --noEmit` production build.
