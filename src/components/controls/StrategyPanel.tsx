import React, { useState } from 'react';
import { ScenarioType } from '../../types/scenario';
import { SimulationMetrics } from '../../types/results';
import { Shuffle, ChevronDown, ChevronRight } from 'lucide-react';

interface StrategyPanelProps {
  scenario: ScenarioType;
  onScenarioChange: (s: ScenarioType) => void;
  availableZones: string[];
  availableStairwells: string[];
  zoneAssignments: Record<string, string>;
  onZoneAssignmentChange: (zoneId: string, stairwellId: string) => void;
  availableFloors: number[];
  floorDelaysS: Record<number, number>;
  onFloorDelayChange: (floor: number, delayS: number) => void;
  seed: number;
  onSeedChange: (seed: number) => void;
  walkingSpeedMin: number;
  walkingSpeedMax: number;
  stairSpeedFactor: number;
  onPhysicsChange: (minSpeed: number, maxSpeed: number, stairFactor: number) => void;
  metrics: SimulationMetrics;
  isCompleted: boolean;
  isPlaying: boolean;
  configNotice: string | null;
  appliedPlanName?: string | null;
  hasCustomRoomWaves?: boolean;
  onClearAppliedPlan?: () => void;
}

const SCENARIO_OPTIONS: {
  id: ScenarioType;
  title: string;
  description: string;
}[] = [
  {
    id: 'BASELINE',
    title: 'Baseline (Simultaneous)',
    description: 'All occupants depart together using the shortest route to any exit.',
  },
  {
    id: 'ZONING',
    title: 'Zoning (Assigned Stairs)',
    description: 'Each building zone is routed strictly through its assigned stairwell.',
  },
  {
    id: 'STAGGERED',
    title: 'Staggered (Phased Floors)',
    description: 'Shortest routes with delayed departure timing configured per floor.',
  },
];

const ZONE_DISPLAY: Record<string, { label: string; dotClass: string }> = {
  ZONE_GREEN: { label: 'Green Zone (NW)', dotClass: 'bg-emerald-400' },
  ZONE_BLUE: { label: 'Blue Zone (NE)', dotClass: 'bg-sky-400' },
  ZONE_PINK: { label: 'Pink Zone (SW)', dotClass: 'bg-pink-400' },
  ZONE_ORANGE: { label: 'Orange Zone (SE)', dotClass: 'bg-orange-400' },
  ZONE_WEST: { label: 'West Zone', dotClass: 'bg-indigo-400' },
  ZONE_EAST: { label: 'East Zone', dotClass: 'bg-teal-400' },
};

function formatStairLabel(stairId: string): string {
  return stairId
    .replace('stair_', 'Stairwell ')
    .replace(/_/g, ' ')
    .toUpperCase();
}

export const StrategyPanel: React.FC<StrategyPanelProps> = ({
  scenario,
  onScenarioChange,
  availableZones,
  availableStairwells,
  zoneAssignments,
  onZoneAssignmentChange,
  availableFloors,
  floorDelaysS,
  onFloorDelayChange,
  seed,
  onSeedChange,
  walkingSpeedMin,
  walkingSpeedMax,
  stairSpeedFactor,
  onPhysicsChange,
  metrics,
  isCompleted,
  isPlaying,
  configNotice,
  appliedPlanName = null,
  hasCustomRoomWaves = false,
  onClearAppliedPlan,
}) => {
  const [showPhysics, setShowPhysics] = useState(false);

  const evacPct =
    metrics.totalOccupants > 0
      ? Math.round((metrics.evacuatedCount / metrics.totalOccupants) * 100)
      : 0;

  return (
    <aside className="h-full bg-[#131a2a] border border-white/[0.08] rounded-xl flex flex-col divide-y divide-white/[0.08]">
      {/* Strategy Selector */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-50">Evacuation Strategy</h2>
          {configNotice && (
            <span className="text-[11px] font-medium text-blue-300 bg-blue-500/15 border border-blue-400/30 px-2 py-0.5 rounded">
              {configNotice}
            </span>
          )}
        </div>

        {appliedPlanName && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/30 px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-emerald-200 truncate" title={appliedPlanName}>
              Optimized: {appliedPlanName}
            </span>
            {onClearAppliedPlan && (
              <button
                type="button"
                onClick={onClearAppliedPlan}
                className="text-[11px] font-semibold text-emerald-300 hover:text-white underline shrink-0 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        )}

        <div className="space-y-2" role="radiogroup" aria-label="Evacuation strategy">
          {SCENARIO_OPTIONS.map((opt) => {
            const active = scenario === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onScenarioChange(opt.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'border-blue-500/70 bg-[#1c253b]'
                    : 'border-white/[0.08] bg-[#0b0f19]/60 hover:bg-[#1c253b]/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-50">{opt.title}</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      active ? 'border-blue-500 bg-blue-500' : 'border-slate-600'
                    }`}
                  >
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contextual Strategy Settings */}
      {scenario === 'ZONING' && availableZones.length > 0 && (
        <div className="p-4 space-y-2.5 bg-[#0b0f19]/40">
          <h3 className="text-xs font-semibold text-slate-200">Zone Stairwell Assignments</h3>
          <div className="space-y-2">
            {availableZones.map((zoneId) => {
              const info = ZONE_DISPLAY[zoneId] ?? { label: zoneId, dotClass: 'bg-slate-400' };
              return (
                <div key={zoneId} className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`zone-select-${zoneId}`}
                    className="inline-flex items-center gap-2 text-xs font-medium text-slate-300"
                  >
                    <span className={`w-2.5 h-2.5 rounded-xs ${info.dotClass}`} />
                    {info.label}
                  </label>
                  <select
                    id={`zone-select-${zoneId}`}
                    value={zoneAssignments[zoneId] || ''}
                    onChange={(e) => onZoneAssignmentChange(zoneId, e.target.value)}
                    className="h-7 bg-[#1c253b] border border-white/[0.1] rounded-md px-2 text-xs text-slate-100 font-medium"
                  >
                    {availableStairwells.map((sw) => (
                      <option key={sw} value={sw}>
                        {formatStairLabel(sw)}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {scenario === 'STAGGERED' && (
        <div className="p-4 space-y-2.5 bg-[#0b0f19]/40">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200">
              {hasCustomRoomWaves ? 'Per-Room Departure Waves Active' : 'Floor Departure Delays'}
            </h3>
            {!hasCustomRoomWaves && <span className="text-[11px] text-slate-400">seconds</span>}
          </div>
          {hasCustomRoomWaves ? (
            <p className="text-[11px] text-emerald-300/90 leading-relaxed">
              Individual room departure waves (+0s onward) are active on top of floor base timings
              — see Escape Action Plan below or click Reset to edit uniform floor delays.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {availableFloors.map((floor) => (
                  <div
                    key={floor}
                    className="bg-[#1c253b] border border-white/[0.08] rounded-md p-2"
                  >
                    <label
                      htmlFor={`delay-floor-${floor}`}
                      className="block text-[11px] font-medium text-slate-400 mb-1"
                    >
                      Floor {floor}
                    </label>
                    <div className="flex items-center gap-1">
                      <input
                        id={`delay-floor-${floor}`}
                        type="number"
                        min={0}
                        max={300}
                        step={5}
                        value={floorDelaysS[floor] ?? 0}
                        onChange={(e) =>
                          onFloorDelayChange(floor, Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-full text-xs font-semibold font-mono text-slate-50 tabular-nums bg-transparent focus:outline-none"
                      />
                      <span className="text-[11px] text-slate-400">s</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-400">
                Analysis parameter only — not a directive for real emergencies.
              </p>
            </>
          )}
        </div>
      )}

      {/* Seed & Movement Parameters */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sim-seed-input" className="text-xs font-semibold text-slate-200">
            Random Seed
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="sim-seed-input"
              type="number"
              value={seed}
              onChange={(e) => onSeedChange(Number(e.target.value) || 1)}
              className="w-20 h-7 bg-[#0b0f19] border border-white/[0.1] rounded-md px-2 text-xs font-mono font-medium text-slate-100 tabular-nums"
            />
            <button
              type="button"
              onClick={() => onSeedChange(Math.floor(1000 + Math.random() * 9000))}
              className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-white/[0.08] bg-[#1c253b] text-slate-300 hover:bg-[#24304c] hover:text-white transition-colors cursor-pointer"
              title="Generate random seed"
              aria-label="Generate random seed"
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Collapsible Physics Parameters */}
        <div>
          <button
            type="button"
            onClick={() => setShowPhysics((p) => !p)}
            className="flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
          >
            {showPhysics ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            Walking Speed &amp; Stair Parameters
          </button>

          {showPhysics && (
            <div className="mt-2.5 p-3 rounded-lg bg-[#0b0f19]/60 border border-white/[0.08] space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="speed-min-input" className="block text-[11px] text-slate-400 mb-1">
                    Min Speed (m/s)
                  </label>
                  <input
                    id="speed-min-input"
                    type="number"
                    step={0.1}
                    min={0.5}
                    max={walkingSpeedMax}
                    value={walkingSpeedMin}
                    onChange={(e) =>
                      onPhysicsChange(
                        Math.max(0.5, Number(e.target.value) || 1.2),
                        walkingSpeedMax,
                        stairSpeedFactor
                      )
                    }
                    className="w-full h-7 bg-[#1c253b] border border-white/[0.1] rounded px-2 text-xs font-mono text-slate-100 tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="speed-max-input" className="block text-[11px] text-slate-400 mb-1">
                    Max Speed (m/s)
                  </label>
                  <input
                    id="speed-max-input"
                    type="number"
                    step={0.1}
                    min={walkingSpeedMin}
                    max={3.0}
                    value={walkingSpeedMax}
                    onChange={(e) =>
                      onPhysicsChange(
                        walkingSpeedMin,
                        Math.max(walkingSpeedMin, Number(e.target.value) || 1.5),
                        stairSpeedFactor
                      )
                    }
                    className="w-full h-7 bg-[#1c253b] border border-white/[0.1] rounded px-2 text-xs font-mono text-slate-100 tabular-nums"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="stair-factor-input" className="text-[11px] text-slate-400">
                  Stair Speed Factor
                </label>
                <input
                  id="stair-factor-input"
                  type="number"
                  step={0.05}
                  min={0.2}
                  max={1.0}
                  value={stairSpeedFactor}
                  onChange={(e) =>
                    onPhysicsChange(
                      walkingSpeedMin,
                      walkingSpeedMax,
                      Math.min(1.0, Math.max(0.2, Number(e.target.value) || 0.6))
                    )
                  }
                  className="w-20 h-7 bg-[#1c253b] border border-white/[0.1] rounded px-2 text-xs font-mono text-slate-100 tabular-nums"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Occupant Status */}
      <div className="p-4 space-y-3 mt-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-200">Live Occupant Status</h3>
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
              isCompleted
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                : isPlaying
                  ? 'bg-blue-500/15 text-blue-300 border-blue-400/30'
                  : metrics.timeS > 0
                    ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                    : 'bg-[#1c253b] text-slate-300 border-white/[0.08]'
            }`}
          >
            {isCompleted
              ? 'Completed'
              : isPlaying
                ? 'Running'
                : metrics.timeS > 0
                  ? 'Paused'
                  : 'Ready'}
          </span>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1.5 tabular-nums">
            <span className="text-slate-400">Evacuated</span>
            <span className="font-mono font-semibold text-slate-100">
              {metrics.evacuatedCount} / {metrics.totalOccupants} ({evacPct}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#0b0f19] overflow-hidden border border-white/[0.06]">
            <div
              className="h-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${evacPct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
          <div className="px-2.5 py-2 rounded-lg bg-[#0b0f19]/60 border border-white/[0.06] flex justify-between">
            <span className="text-slate-400">Waiting</span>
            <span className="font-mono font-semibold text-slate-200">{metrics.waitingCount}</span>
          </div>
          <div className="px-2.5 py-2 rounded-lg bg-blue-500/10 border border-blue-400/25 flex justify-between">
            <span className="text-blue-200">Moving</span>
            <span className="font-mono font-semibold text-blue-300">{metrics.movingCount}</span>
          </div>
          <div className="px-2.5 py-2 rounded-lg bg-red-500/10 border border-red-400/25 flex justify-between">
            <span className="text-red-200">Queued</span>
            <span className="font-mono font-semibold text-red-300">{metrics.queuedCount}</span>
          </div>
          <div className="px-2.5 py-2 rounded-lg bg-emerald-500/10 border border-emerald-400/25 flex justify-between">
            <span className="text-emerald-200">Exited</span>
            <span className="font-mono font-semibold text-emerald-300">
              {metrics.evacuatedCount}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};
