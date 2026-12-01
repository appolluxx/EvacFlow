---
name: EvacFlow
description: Deterministic 2D building evacuation simulator and decision-support workbench using a crisp 3-layer dark analytics shell.
colors:
  cobalt-accent: "#3b82f6"
  cobalt-action: "#155dfc"
  cobalt-action-hover: "#2b7fff"
  obsidian-base: "#0b0f19"
  slate-surface: "#131a2a"
  slate-raised: "#1c253b"
  slate-raised-hover: "#24304c"
  ice-ink: "#f8fafc"
  slate-body: "#e2e8f0"
  slate-secondary: "#94a3b8"
  slate-muted: "#64748b"
  emerald-egress: "#10b981"
  sky-moving: "#38bdf8"
  amber-caution: "#f59e0b"
  orange-congested: "#f97316"
  red-critical: "#ef4444"
typography:
  display:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.333
    letterSpacing: "normal"
    fontFeature: "tnum"
  headline:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "-0.025em"
  title:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.429
    letterSpacing: "normal"
  body:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.375
    letterSpacing: "normal"
  label:
    fontFamily: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.333
    letterSpacing: "normal"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.333
    letterSpacing: "normal"
    fontFeature: "tnum"
rounded:
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  control: "10px"
  md: "12px"
  card: "14px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.cobalt-action}"
    textColor: "{colors.ice-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 14px"
    height: "32px"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-action-hover}"
  button-primary-paused:
    backgroundColor: "{colors.amber-caution}"
    textColor: "{colors.obsidian-base}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "0 14px"
    height: "32px"
  button-raised:
    backgroundColor: "{colors.slate-raised}"
    textColor: "{colors.slate-body}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "6px 10px"
    height: "32px"
  button-raised-hover:
    backgroundColor: "{colors.slate-raised-hover}"
    textColor: "{colors.ice-ink}"
  segmented-group:
    backgroundColor: "{colors.obsidian-base}"
    rounded: "{rounded.lg}"
    padding: "2px"
    height: "32px"
  segmented-item-active:
    backgroundColor: "{colors.slate-raised}"
    textColor: "{colors.ice-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 10px"
  card-surface:
    backgroundColor: "{colors.slate-surface}"
    textColor: "{colors.ice-ink}"
    rounded: "{rounded.xl}"
    padding: "16px"
  kpi-card:
    backgroundColor: "{colors.slate-surface}"
    textColor: "{colors.ice-ink}"
    typography: "{typography.display}"
    rounded: "{rounded.xl}"
    padding: "14px"
  input-field:
    backgroundColor: "{colors.slate-raised}"
    textColor: "{colors.ice-ink}"
    typography: "{typography.mono}"
    rounded: "{rounded.md}"
    padding: "0 8px"
    height: "28px"
  pill-semantic:
    textColor: "{colors.ice-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  modal-dialog:
    backgroundColor: "{colors.slate-surface}"
    textColor: "{colors.ice-ink}"
    rounded: "{rounded.2xl}"
    padding: "24px"
---

# Design System: EvacFlow

## Overview

**Creative North Star: "The Standard Dark Analytics Shell"**

EvacFlow executes a Standard Dark Analytics Shell at Linear's craft bar: crisp geometric hierarchy, zero visual clutter, and tactile controls built for high-focus evacuation simulation and field walkthroughs. Every structural chrome surface recedes across three calibrated dark slate planes separated exclusively by 1px translucent hairline rules, allowing the live 2D architectural floor plan, occupant movement dots, density heatmap bands, and plain-English bottleneck diagnostics to command immediate attention.

Rather than decorating a dashboard with drop shadows, marketing gradients, or nested chrome boxes, the interface keeps telemetry grounded in precision. Primary actions sit in a compact cobalt register, operational density thresholds reserve the 10% semantic color budget, and all quantitative readouts share aligned monospaced numerals so safety researchers and school facility coordinators can compare Baseline, Zoning, and Staggered evacuation dynamics without visual friction. This system strictly enforces 100% clear English copy and transparent reporting of synthetic model conditions.

**Key Characteristics:**
- **Three-plane dark slate architecture:** Obsidian base canvas (`#0b0f19`), slate card surfaces (`#131a2a`), and raised interactive controls (`#1c253b`) define spatial order without drop shadows.
- **Strict 60/30/10 chromatic discipline:** 60% dark slate structural planes, 30% crisp ice/slate typography and cobalt interactive controls, and 10% semantic density and agent-state signals.
- **Interactive spatial telemetry:** Selecting or hovering a ranked bottleneck row highlights that exact corridor or stairwell segment directly on the 2D floor plan and switches floors automatically.
- **Aligned tabular metrics:** Self-hosted `JetBrains Mono` (`500`, `600`, `700`) with `tabular-nums` locks ticking timers, peak densities, queue waits, and batch tables cleanly into columns.
- **Cross-device diagnostic clarity:** Desktop 12-column workbench splits and dense comparison tables collapse cleanly into touch-friendly single-column layouts and diagnostic cards below `640px`.

## Colors

EvacFlow pairs deep low-glare obsidian and slate surfaces with crisp cool typography, a single cobalt interactive brand accent, and threshold-driven safety signals.

### Primary
- **Cobalt Accent** (`#3b82f6`): Defined as `--evac-accent` for global `:focus-visible` outlines, text selection highlights (`35%` alpha), the Recharts evacuation progress curve and gradient fill, Zoning comparison bars, and Exit 3 map markers.
- **Cobalt Action** (`#155dfc`): Compiled solid primary fill for high-intent simulation triggers (`Start Simulation`, `Run 10-Iteration Comparison`, `Run All 3 Strategies`) paired with pure `#f8fafc` / `#ffffff` ink; used at `20%` translucent tint with `blue-400/35` borders on secondary header badges (`Batch Compare`).
- **Cobalt Action Hover** (`#2b7fff`): Hover fill transition for solid cobalt action buttons and active strategy accents.

### Neutral
- **Obsidian Base** (`#0b0f19`): Defined as `--evac-bg-base` for the root viewport shell, recessed 2D CAD floor plan ground, segmented control tracks, inset progress tracks, form inputs, and scrollbar tracks.
- **Slate Surface** (`#131a2a`): Defined as `--evac-bg-surface` for the sticky header, footer, primary workbench cards, docked transport bar, legend strip, KPI cards, and batch comparison modal dialog.
- **Slate Raised** (`#1c253b`): Defined as `--evac-bg-raised` for secondary/utility buttons, active segmented pills, table header bands, chart tooltips, modal numeric inputs, building corridor rings on canvas, and scrollbar thumbs (`#2b3858` on scrollbar thumb hover).
- **Slate Raised Hover** (`#24304c`): Interactive hover plane for raised utility, export, and cancel/close buttons.
- **Ice Ink** (`#f8fafc`): Defined as `--evac-text-primary` for brand wordmarks, KPI numerals, primary button labels, active segmented options, and high-contrast headings.
- **Slate Body** (`#e2e8f0`): Primary body ink for summary sentences, raised button labels, table values, and courtyard hall labels.
- **Slate Secondary** (`#94a3b8`): Defined as `--evac-text-secondary` for KPI captions, chart axis ticks, form hints, inactive segmented options, and waiting occupant dots (`48%` opacity on canvas).
- **Slate Muted** (`#64748b`): Neutral reference fill for Baseline bars in batch strategy comparison charts and unchecked radio outlines.

### Semantic Status Signals
- **Emerald Egress** (`#10b981`): Signals safe/low density (`< 1.0 persons/m²`), completed status pills, evacuated counters, Staggered bars, stairwell shafts, and Exit 2 / Sports Field Assembly B.
- **Sky Moving** (`#38bdf8`): Dedicated solely to actively moving occupant dots on the 2D canvas and the corresponding legend key.
- **Amber Caution** (`#f59e0b`): Signals moderate density (`1.0–2.0 persons/m²`), paused simulation state, the active `Pause` transport button (with dark `#020617` ink), stairwell type badges, Mode B stairwell dashed edges, and active bottleneck highlight rings (`#fbbf24` / `#fde047` on canvas).
- **Orange Congested** (`#f97316`): Signals high density (`2.0–3.0 persons/m²`), active `Heatmap On` toggle state (`15%` tint), and Exit 4.
- **Red Critical** (`#ef4444`): Signals critical crowd density (`>= 3.0 persons/m²`), queued occupant dots waiting for downstream capacity, graph validation issues, batch execution errors, and Assembly Area A muster icon.

*(Spatial Zone Coding on Courtyard Canvas: Pink `#f472b6`/`#ec4899`, Green `#34d399`, Blue `#60a5fa`, Orange `#fb923c`, plus Indigo `#818cf8` and Teal `#2dd4bf` for West/East wings are restricted to room tiles, routing lines, and zone-assignment keys.)*

### Named Rules
**The 60/30/10 Restraint Rule.** Keep 60% of every viewport in dark slate surfaces (`#0b0f19`, `#131a2a`, `#1c253b`), 30% in neutral ink and cobalt controls, and 10% in semantic status accents so crowd congestion spikes register instantaneously.

**The Semantic Signal Monopoly Rule.** Reserve emerald, amber, orange, and red exclusively for safety thresholds, queue states, and validation feedback; never spend those hues on decorative chrome or neutral navigation.

## Typography

**Display Font:** JetBrains Mono (self-hosted via `@fontsource/jetbrains-mono` weights 500, 600, 700, with `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` fallback)
**Body Font:** System UI Sans (`ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`)
**Label/Mono Font:** System UI Sans for dense controls and headings; `JetBrains Mono` with `font-variant-numeric: tabular-nums` for live timers, KPI numerals, seeds, and tabular telemetry

**Character:** Native system sans keeps dense multi-column analytical controls razor-sharp at compact `12px–14px` sizes, while self-hosted `JetBrains Mono` with tabular numerals anchors every real-time counter and quantitative metric against horizontal layout shift during rapid `0.1s` fixed-timestep playback.

### Hierarchy
- **Display** (`700`, `1.5rem` / `24px`, `1.333` line-height, `JetBrains Mono`, `tabular-nums`): Primary KPI numerals (`Elapsed Time`, `Peak Crowd Density`, `Longest Queue Wait`, `Congested Passages`).
- **Headline** (`700`, `1rem` / `16px`, `1.5` line-height, `-0.025em` tight tracking on brand mark): Sticky header wordmark (`EvacFlow`) and modal dialog titles (`Batch Strategy Comparison`).
- **Title** (`600`, `0.875rem` / `14px`, `1.429` line-height): Panel and card headers (`Evacuation Strategy`, `Evacuation Progress Over Time`, `Strategy Comparison`, `Where Congestion Occurred`).
- **Body** (`400`, `0.875rem` / `14px` at `1.375` line-height for plain-English summary banners; `0.75rem` / `12px` at `1.333–1.625` line-height for workbench controls, strategy descriptions, and table cells): Plain-English outcomes and diagnostic explanations.
- **Label** (`500–600`, `0.75rem` / `12px` for interactive controls, legend items, and table headers; `11px` for status/severity pills, form field labels, and helper captions): Action buttons, segmented toggles, badges, and metadata.
- **Mono** (`500–600`, `0.75rem` / `12px` to `0.875rem` / `14px`, `JetBrains Mono`, `tabular-nums`): Transport clock (`0.0s`), evacuated ratio (`0 / 875`), table densities, queue counts, random seed inputs, and floor delay inputs.

### Named Rules
**The Tabular Precision Rule.** Every numeric readout that updates over time or aligns across rows—timers, densities, queue counts, percentages, and seeds—must carry `tabular-nums` (and `JetBrains Mono` for primary figures) so columns never jitter during simulation playback.

**The Two-Voice Ceiling Rule.** Never introduce a third display or serif typeface; pair only `ui-sans-serif` for plain-English prose and controls with `JetBrains Mono` for calibrated measurements.

## Layout

EvacFlow uses a full-height dark workbench (`min-h-screen flex flex-col overflow-x-hidden`) centered inside a `1440px` (`max-w-[1440px]`) container with `16px` horizontal padding on mobile scaling to `24px` at `640px` (`sm:`). Vertical rhythm holds tightly to a `14px` (`py-3.5 space-y-3.5`) stack inside `<main>` and `16px` (`gap-4`) grid gutters, keeping both the 2D building canvas and the 4-KPI telemetry strip cleanly anchored inside the initial `1440x900` desktop viewport.

- **Sticky Header:** Single-row `~53px` bar (`py-2.5`) pinning brand identity, building model selector + validation badge, and file/batch actions (`Import JSON`, `Export JSON`, `Run CSV`, `Batch Compare`). Below `640px`, the building selector wraps cleanly onto a second row (`order-3 w-full`).
- **Primary 2-Column Split (`>= 1024px`):** A 12-column CSS grid pairs the interactive 2D floor plan card (`8` cols at `1024px`, `9` cols at `1280px`) with the right strategy & live status rail (`4` cols at `1024px`, `3` cols at `1280px`, resolving to `~336px` at `1440px`).
- **Responsive Canvas Viewport:** Scales cleanly across breakpoints (`240px` base mobile, `380px` at `640px`, `430px` at `1024px`, `450px` at `1280px`) above docked occupant, density, and courtyard zone legend strips.
- **Analytics & Diagnostics Stack:** Plain-English outcome summary -> 4-KPI strip (`grid-cols-2 lg:grid-cols-4 gap-4`) -> 2-column chart/comparison row (`grid-cols-1 lg:grid-cols-2 gap-4`) -> Bottleneck Ranking table (desktop `>= 640px`) that collapses into stacked touch cards (`< 640px`).

### Named Rules
**The Spatial-First Split Rule.** Keep the 2D floor plan canvas and its docked transport bar dominant above the fold (`>= 66%` desktop width) with the strategy rail docked beside it, never burying playback controls in drawers or secondary tabs.

**The Desktop Table / Mobile Card Rule.** Render dense multi-column diagnostics (`Where Congestion Occurred` and `Batch Comparison`) as hairline-ruled tables at `>= 640px` and as stacked summary cards below `640px` so horizontal page scrolling never occurs.

## Elevation & Depth

EvacFlow uses **zero box-shadows** across the entire application. Instead of ambient blur or drop shadows, elevation is communicated purely through three dark slate tonal layers paired with `1px` translucent white hairline borders.

- **Plane 0 — Recessed Ground (`#0b0f19`):** Holds the outer application canvas, the 2D CAD floor plan viewport, inset empty wells (`65%`–`75%` opacity), segmented control tracks, progress tracks, and secondary radio states (`60%` opacity).
- **Plane 1 — Structural Card Surface (`#131a2a`):** Elevates the sticky top bar, footer, primary canvas container, KPI tiles, chart cards, bottleneck panel, and modal dialog (`1px solid rgba(255, 255, 255, 0.08)` border; `rgba(255, 255, 255, 0.10)` on modal shell and floating canvas pills).
- **Plane 2 — Raised Control & Overlay Surface (`#1c253b`):** Lifts tactile buttons (`#24304c` hover), active segmented pills (`rgba(255, 255, 255, 0.12)` border), selected strategy radio cards (`rgba(59, 130, 246, 0.70)` border), table headers, modal inputs, and Recharts hover tooltips (`rgba(255, 255, 255, 0.14)` strong border).
- **Modal Backdrop Scrim:** Overlays the workbench at `rgba(11, 15, 25, 0.80)` with a light `backdrop-blur-xs` (`4px`) to isolate paired-seed batch configuration without harsh contrast jumps.

### Named Rules
**The Border-Over-Shadow Rule.** Never add drop shadows or blurred outer glows to cards, buttons, or modals; establish every plane boundary with tonal step shifts (`#0b0f19` -> `#131a2a` -> `#1c253b`) and `1px` translucent borders (`0.06` to `0.14` white alpha).

**The Three-Plane Ceiling Rule.** Keep stacked containers within three dark slate planes (`base`, `surface`, `raised`) plus interactive hover (`#24304c`); never nest cards inside cards beyond one recessed inset well.

## Shapes

Corner radii tighten systematically as elements shrink from macro containers to inline indicators:

- **Modal Dialogs (`16px` / `rounded-2xl`):** `BatchModal` container (`max-w-3xl`).
- **Primary Structural Cards & Banners (`12px` / `rounded-xl`):** Canvas frame, strategy rail, KPI cards, chart cards, summary banner, bottleneck panel, import/validation notices, and batch input wells.
- **Interactive Controls & Inner Containers (`8px` / `rounded-lg`):** Primary and raised buttons, segmented group tracks, select dropdowns, zoom control strip, strategy radio options, nested data tables, and Recharts tooltips.
- **Sub-Controls & Floating Badges (`6px` / `rounded-md`):** Active segmented pills, zoom icon buttons, floating floor/segment canvas pills, compact `28px` selects/inputs, and validation badges.
- **Compact Inputs & Notices (`4px` / `rounded`):** Inline speed/stair numeric inputs, transient config notices, and `8px` custom scrollbar thumb.
- **Micro Swatches & Full Pills (`2px` / `rounded-xs` & `9999px` / `rounded-full`):** `10px–12px` square density/zone keys use `2px` corners; status badges, severity pills, progress bars, radio indicators, and occupant dots are fully rounded.
- **CAD Canvas Geometry:** Vector classrooms (`roundRect` `0.35–0.45m` radius), stairwell shafts with 5 horizontal tread ticks, directional exit arrowheads, dashed muster boundaries (`0.6m / 0.4m`), and state-scaled circular occupant dots (`0.34m` waiting, `0.42m` moving, `0.48m` queued).

### Named Rules
**The Nested Radius Discipline Rule.** Outer structural cards hold `12px` corners while nested tables, radio options, and segmented tracks step down to `8px`, and inner active pills step down to `6px`, preventing concentric corner pinching.

## Components

Controls favor compact `28px–32px` heights, crisp `1px` borders, `150ms` color transitions, and a unified `2px solid #3b82f6` keyboard focus ring (`outline-offset: 2px`).

### Buttons
- **Shape:** Gently curved control edges (`8px` radius).
- **Primary Play / CTA:** `32px` height (`h-8`), `0 14px` horizontal padding, `#155dfc` cobalt background (`#2b7fff` hover), `#ffffff` `12px` semibold label with `14px` leading icon (`Play`, `BarChart3`). Switches to `#f59e0b` amber (`#fbbf24` hover) with `#020617` dark ink when simulation is actively playing (`Pause`). Disabled at `40%–50%` opacity.
- **Raised Control / Export:** `32px` height (`h-8`) in transport bar or `6px 10px` padding in header/charts, `#1c253b` raised slate (`#24304c` hover), `1px solid rgba(255, 255, 255, 0.08)`, `#e2e8f0` `12px` medium ink (`#ffffff` hover).
- **Tinted Batch & Toggle Variants:** `Batch Compare` uses `rgba(37, 99, 235, 0.20)` fill with `blue-400/35` border (`30%` hover); `Heatmap On` uses `rgba(249, 115, 22, 0.15)` fill with `orange-400/40` border and `#fdba74` ink; `Cancel Run` uses `rgba(239, 68, 68, 0.15)` fill with `red-400/35` border.

### Segmented Controls
- **Style:** Recessed `#0b0f19` track (`32px` height, `2px` internal padding, `8px` radius, `1px solid rgba(255, 255, 255, 0.08)`) grouping mutually exclusive options (`1x / 2x / 5x / 10x` playback speeds and `All Floors / Fl. 1–3` view filters).
- **Active / Inactive States:** Active option lifts onto `#1c253b` with `1px solid rgba(255, 255, 255, 0.12)`, `6px` radius, and `#ffffff` text; inactive options render `#94a3b8` (`#e2e8f0` on hover) with `150ms` transition.

### Chips & Semantic Pills
- **Style:** `11px` (`text-[11px]`) semibold text inside `2px 8px` (`px-2 py-0.5` or `py-1`) `rounded-full` status pills (`Low`, `Moderate`, `High`, `Critical`, `Ready`, `Running`, `Paused`, `Completed`) or `rounded-md` / `rounded` type badges (`Graph Valid`, `Corridor`, `Stairwell`).
- **Color Assignment:** `15%` translucent semantic background paired with `30%–40%` matching border alpha and high-contrast `200`/`300`-step tinted text over dark surfaces.

### Cards / Containers
- **Corner Style:** `12px` (`rounded-xl`) for all dashboard cards, KPI tiles (`14px` padding), summary banner (`10px 16px` padding), and the strategy rail (`divide-y divide-white/[0.08]`).
- **Background & Border:** `#131a2a` fill with `1px solid rgba(255, 255, 255, 0.08)` hairline perimeter and zero box-shadow.
- **Strategy Radio Cards:** Full-width `12px`-padded `8px`-radius interactive cards shifting from `rgba(11, 15, 25, 0.60)` + `rgba(255, 255, 255, 0.08)` border to `#1c253b` + `rgba(59, 130, 246, 0.70)` border with a `14px` cobalt radio indicator when selected.

### Inputs / Fields
- **Style:** `28px` height (`h-7`) in the compact strategy rail (`#0b0f19` or `#1c253b` fill, `1px solid rgba(255, 255, 255, 0.10)`, `6px` or `4px` radius) and `py-1.5 px-3` (`14px` semibold `JetBrains Mono`) in the `BatchModal` config tiles.
- **Focus:** Inherits global `2px solid #3b82f6` (`outline-offset: 2px`) focus ring on keyboard navigation; floor delay tile inputs sit cleanly inside recessed `#1c253b` mini-cards.

### Navigation
- **Top Workbench Bar:** Sticky `z-40` `#131a2a` header with `1px` bottom hairline, `32px` cobalt icon badge + `EvacFlow` wordmark, building model `<select>` + validation badge, and right-aligned utility/batch button cluster.
- **Docked Canvas Transport Bar:** Integrated top strip inside the canvas card holding primary playback (`Start Simulation` / `Pause` / `Resume` / `Replay`, `Step`, `Reset`), speed segmented group, floor switcher, `Heatmap` toggle, and live `JetBrains Mono` `Time` / `Evacuated` telemetry.

### Signature Component: Interactive Bottleneck Row
Links tabular diagnostics directly to the 2D floor map. Each ranked passage row (`12px` cells in `#131a2a` table at `>= 640px`, or `12px`-padded `8px`-radius card below `640px`) displays `#Rank`, human-readable `edgeLabel`, `Stairwell`/`Corridor` tag, `Severity` pill, `Peak Density`, `Time >= 2.0 p/m²`, `Max Queue`, and plain-English `Finding & Next Check`. Hovering (`rgba(28, 37, 59, 0.70)`) or clicking/pressing `Enter`/`Space` highlights the row in `rgba(245, 158, 11, 0.10)` with an inset `1px` `rgba(251, 191, 36, 0.40)` ring, reveals an amber `Crosshair` icon, switches the canvas to the affected floor, and draws an amber dashed beacon directly over that edge on the 2D building plan.

## Do's and Don'ts

### Do:
- **Do** enforce the 3-layer dark slate elevation (`#0b0f19` -> `#131a2a` -> `#1c253b`) with `1px solid rgba(255, 255, 255, 0.08)` borders and zero drop shadows.
- **Do** apply `JetBrains Mono` (`tabular-nums`) to every live timer, occupant count, density readout, seed, and table metric column.
- **Do** preserve the 60/30/10 color balance so semantic emerald/amber/orange/red hues remain unmistakable signals for egress safety and crowd thresholds.
- **Do** keep all UI labels, legends, tooltips, and bottleneck explanations in plain, concise English rather than exposing raw graph IDs.
- **Do** maintain clear `2px solid #3b82f6` `:focus-visible` indicators and `>= 4.5:1` text contrast across all dark surfaces and translucent semantic pills.
- **Do** collapse desktop tables into stacked summary cards below `640px` (`sm:`) so mobile field reviews remain readable without horizontal page overflow.

### Don't:
- **Don't** add drop shadows, frosted glass chrome cards, or multi-stop decorative gradients to workbench panels or buttons.
- **Don't** mix non-English UI strings, decorative kickers/eyebrows above headings, or emoji/unicode glyph icons in place of `lucide-react` stroke icons.
- **Don't** reset or mutate active playback speed controls with distracting animations or hide primary transport controls behind secondary tabs.
- **Don't** spend amber, orange, or red accents on neutral buttons, borders, or decorative charts where they could dilute `>= 2.0 p/m²` bottleneck alerts.
- **Don't** stack more than three dark slate surface tiers or nest bordered card containers arbitrarily inside existing cards.
