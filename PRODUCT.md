# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Safety researchers, school safety coordinators, and facility planners reviewing building evacuation dynamics across two environments:
- **Desktop research / lab analysis:** Running multi-iteration paired-seed experiments, inspecting density heatmaps, analyzing bottleneck rankings, and exporting CSV/JSON records.
- **Tablet & mobile field review:** Reviewing floor plans, zone assignments, and evacuation flow behavior on site during walkthroughs or meetings.

## Product Purpose

EvacFlow is a 100% client-side 2D agent-based building evacuation simulator and decision-support prototype. It enables users to load multi-story school building graphs, observe real-time fixed-timestep occupant movement and congestion on an interactive 2D floor plan, compare three evacuation strategies (**Baseline**, **Zoning**, **Staggered**) under identical seeded conditions, and pinpoint corridor or stairwell bottlenecks before running supervised drills.

## Positioning

- **Headless deterministic simulation core decoupled from the UI:** Both interactive 2D playback and multi-run batch experiments share the exact same SI-unit simulation engine (`0.1s` fixed time steps, local segment density decay, storage capacity limits, and strict FIFO queues), ensuring frame rate never alters mathematical outcomes.
- **Honest decision-support prototype:** Separates verified simulation math from empirical validation, reports unfavorable scenario results transparently without hard-coding wins, and surfaces clear assumptions and non-goals.

## Operating Context

- **Primary arrival flow:** Interactive 2D simulation first — users immediately see the active 2D floor plan with straightforward transport controls (start, pause, step, reset, speed, floor filter, heatmap toggle), supported by live status, strategy configuration, and clear plain-English analytics below and beside it.
- **Built-in datasets:**
  1. `Courtyard 4-Zone School Model (Building 6 Layout)` — 3 floors, 4 zones (`Pink`, `Green`, `Blue`, `Orange`), 4 stairwells, 4 ground exits, 2 assembly areas.
  2. `Standard 3-Story School Model` — 3 floors, 21 classrooms, 756 occupants, 2 stairwells, 2 exits.
- **Data workflow:** Supports validated JSON building import/export and CSV export of run summaries, evacuation curves, bottleneck rankings, and raw multi-run batches.

## Capabilities and Constraints

- **Client-side only (v1):** React + Vite + TypeScript + Tailwind CSS + HTML5 Canvas + Recharts + Web Worker. No backend server, auth, or external database.
- **Language:** Entire web interface, labels, tooltips, datasets, and outputs must be in clear English (no Thai UI copy in this version).
- **Privacy & safety boundaries:** Uses only the two built-in synthetic mock datasets plus user-imported validated JSON graphs. Never collects personal student/staff identifiers, never claims empirical validation without drill records, and never presents simulated results (including Staggered floor delays) as certified emergency directives.
- **Strict model fidelity:** SI units (`m`, `s`, `persons/m²`), deterministic Mulberry32 PRNG seeds, explicit separation of storage vs. flow constraints, and honest reporting of incomplete runs.

## Brand Commitments

- **Product name:** EvacFlow
- **Visual direction preference (user-confirmed canon):** Standard Dark Analytics Shell executed at **Linear**'s craft bar — crisp layout geometry, ultra-clean hierarchy, zero visual noise, fast tactile controls.
- **Design constraints explicitly requested by user:** Combine **Impeccable** and **UI/UX Pro Max** design principles — clear visual hierarchy, effortless button ergonomics, scannable plain-English outputs, 3-layer dark surface elevation (`#0b0f19` -> `#131a2a` -> `#1c253b`) with subtle `rgba(255,255,255,0.08)` 1px borders, strict 60/30/10 color discipline, WCAG AA >= 4.5:1 contrast, max 2 font families, `tabular-nums` on metrics, and 8pt spacing rhythm.

## Evidence on Hand

- Full engineering specification in `README.md` (Sections 1–24).
- Verified headless simulation engine, Dijkstra pathfinder, graph validator, Web Worker batch runner, and 49 passing unit/integration tests (`tests/`).
- Two built-in synthetic building datasets (`src/data/building6Model.ts`, `src/data/defaultSchoolBuilding.ts`).
- Gaps explicitly flagged: Not yet empirically validated against real supervised school drill measurements.

## Product Principles

1. **Spatial Clarity Leads:** The 2D building canvas and live occupant movement lead the experience, free of overlapping UI clutter.
2. **One Engine, Zero Shortcuts:** Every number, chart, and dot reflects real fixed-step physics from the headless engine.
3. **Plain-English Comprehension:** Metrics and bottleneck rankings explain *what happened*, *where*, and *why* in clear human terms rather than exposing internal graph IDs.
4. **Cross-Device Readiness:** Controls, typography, and floor plan legibility hold cleanly from wide desktop labs down to tablets and phones.
5. **Scientific Transparency:** Synthetic datasets, paired seeds, unfavorable comparisons, and model limitations are always clearly labeled.
