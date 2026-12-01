---
version: 1
slug: "src-app-app-tsx"
primary_target: "src/app/App.tsx"
related_targets: []
---

# Surface Brief — EvacFlow Main Workbench (`src/app/App.tsx`)

- **Scope & Mode:** Full web workspace (`Operate` mode, code-led build path).
- **Audience & Job:** Safety researchers & school facility coordinators running desktop simulations and tablet/mobile field reviews to understand occupant movement, crowd density bottlenecks, and strategy comparisons (`Baseline`, `Zoning`, `Staggered`).
- **Constraints:** 100% English UI, client-side only, lossless preservation of headless simulation engine & 49 tests, honest synthetic mock disclaimer.

## Direction contract

**THESIS:** EvacFlow executes the **Standard Dark Analytics Shell** at **Linear**'s craft level — stripping out visual clutter, Thai/English mix-ups, and buried controls so a researcher operates the 2D building simulation and reads plain-English bottlenecks within seconds.

**OWN-WORLD:** Strict 3-layer dark engineering palette (`#0b0f19` base canvas, `#131a2a` card surface, `#1c253b` raised/hover control layer), `1px solid rgba(255, 255, 255, 0.08)` borders, 60/30/10 color balance (60% obsidian/slate surfaces, 30% `#f8fafc`/`#94a3b8` crisp text & `#3b82f6` cobalt primary actions, 10% semantic status signals: `#10b981` egress/safe, `#f59e0b` moderate, `#f97316` high, `#ef4444` critical/queued), crisp system UI sans (`ui-sans-serif, system-ui`) + `JetBrains Mono` / `tabular-nums` for metric precision, strict 8pt spacing rhythm, and unified dark architectural CAD rendering on the 2D Canvas.

**STORY:** Upon opening, the visitor immediately sees the interactive 2D building floor plan populated with waiting occupants, hits **Start** with a single click above the map, watches live density heatmaps and queues evolve, switches strategies or adjusts floor delays effortlessly on the right rail, and reads plain-English outcomes, curves, and clickable bottleneck rankings below.

**FIRST VIEWPORT:** Matches `.impeccable/mocks/decision/canon.html`: 56px top bar (brand, building selector, valid badge, Import/Export/CSV, primary Batch Compare button); 2-column primary grid (`1fr` 2D floor plan card with docked Play/Step/Reset/Speed/Floor/Heatmap toolbar + docked Legend strip; `340px` right strategy & live occupant status rail); anchored by the 4-KPI strip (`Elapsed Time`, `Peak Density`, `Longest Queue Wait`, `Congested Passages`) cleanly scannable across desktop and smoothly collapsing on tablet/mobile. **Signature interaction:** clicking or hovering any bottleneck row highlights that exact corridor/stairwell segment directly on the 2D floor plan and switches to its floor.

**FORM:** Standard Dark Analytics Shell (`canon`, user-selected category standard executed at Linear craft bar; `seed:0d42b37c43f0b4cc`; sketch reference `.impeccable/mocks/decision/canon.html`).

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
