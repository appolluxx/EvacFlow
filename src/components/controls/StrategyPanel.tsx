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
  ZONE_GREEN: { label: 'Green Zone (NW)', dotClass: 'bg-emerald-600' },
  ZONE_BLUE: { label: 'Blue Zone (NE)', dotClass: 'bg-blue-600' },
  ZONE_PINK: { label: 'Pink Zone (SW)', dotClass: 'bg-pink-600' },
  ZONE_ORANGE: { label: 'Orange Zone (SE)', dotClass: 'bg-orange-600' },
  ZONE_WEST: { label: 'West Zone', dotClass: 'bg-indigo-600' },
  ZONE_EAST: { label: 'East Zone', dotClass: 'bg-teal-600' },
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
}) => {
  const [showPhysics, setShowPhysics] = useState(false);

  const evacPct =
    metrics.totalOccupants > 0
      ? Math.round((metrics.evacuatedCount / metrics.totalOccupants) * 100)
      : 0;

  return (
    <aside className="bg-white border border-slate-200 rounded-xl flex flex-col divide-y divide-slate-200">
      {/* Section 1: Evacuation Strategy */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Evacuation Strategy</h2>
          {configNotice && (
            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
              {configNotice}
            </span>
          )}
        </div>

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
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-blue-950' : 'text-slate-900'
                    }`}
                  >
                    {opt.title}
                  </span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      active ? 'border-blue-600 bg-blue-600' : 'border-slate-300'
                    }`}
                  >
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Contextual Strategy Settings (Zoning / Staggered) */}
      {scenario === 'ZONING' && availableZones.length > 0 && (
        <div className="p-4 space-y-2.5 bg-slate-50/70">
          <h3 className="text-xs font-semibold text-slate-900">Zone Stairwell Assignments</h3>
          <div className="space-y-2">
            {availableZones.map((zoneId) => {
              const info = ZONE_DISPLAY[zoneId] ?? { label: zoneId, dotClass: 'bg-slate-500' };
              return (
                <div key={zoneId} className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`zone-select-${zoneId}`}
                    className="inline-flex items-center gap-2 text-xs font-medium text-slate-700"
                  >
                    <span className={`w-2.5 h-2.5 rounded-xs ${info.dotClass}`} />
                    {info.label}
                  </label>
                  <select
                    id={`zone-select-${zoneId}`}
                    value={zoneAssignments[zoneId] || ''}
                    onChange={(e) => onZoneAssignmentChange(zoneId, e.target.value)}
                    className="bg-white border border-slate-300 rounded-md px-2 py-1 text-xs text-slate-800 font-medium"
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
        <div className="p-4 space-y-2.5 bg-slate-50/70">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900">Floor Departure Delays</h3>
            <span className="text-[11px] text-slate-500">seconds</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {availableFloors.map((floor) => (
              <div key={floor} className="bg-white border border-slate-200 rounded-md p-2">
                <label
                  htmlFor={`delay-floor-${floor}`}
                  className="block text-[11px] font-medium text-slate-600 mb-1"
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
                    className="w-full text-xs font-semibold text-slate-900 tabular-nums bg-transparent focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-400">s</span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            Analysis parameter only — not a directive for real emergency response.
          </p>
        </div>
      )}

      {/* Section 3: Seed & Agent Movement Settings */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="sim-seed-input" className="text-xs font-semibold text-slate-900">
            Random Seed
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="sim-seed-input"
              type="number"
              value={seed}
              onChange={(e) => onSeedChange(Number(e.target.value) || 1)}
              className="w-20 bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-medium text-slate-900 tabular-nums"
            />
            <button
              type="button"
              onClick={() => onSeedChange(Math.floor(1000 + Math.random() * 9000))}
              className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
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
            className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            {showPhysics ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            Walking Speed &amp; Stair Parameters
          </button>

          {showPhysics && (
            <div className="mt-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Min Speed (m/s)
                  </label>
                  <input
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
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Max Speed (m/s)
                  </label>
                  <input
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
                    className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] text-slate-600">Stair Speed Factor</label>
                <input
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
                  className="w-20 bg-white border border-slate-300 rounded px-2 py-1 text-xs tabular-nums"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section 4: Live Occupant Status Breakdown */}
      <div className="p-4 space-y-3 mt-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900">Live Occupant Status</h3>
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              isCompleted
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : isPlaying
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            {isCompleted ? 'Completed' : isPlaying ? 'Running' : 'Ready'}
          </span>
        </div>

        {/* Progress Bar */}
        <div>
          <div className="flex justify-between text-xs mb-1 tabular-nums">
            <span className="text-slate-600">Evacuated</span>
            <span className="font-semibold text-slate-900">
              {metrics.evacuatedCount} / {metrics.totalOccupants} ({evacPct}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-200"
              style={{ width: `${evacPct}%` }}
            />
          </div>
        </div>

        {/* Clean 2x2 Breakdown Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
          <div className="px-2.5 py-1.5 rounded-md bg-slate-50 border border-slate-200 flex justify-between">
            <span className="text-slate-600">Waiting</span>
            <span className="font-semibold text-slate-900">{metrics.waitingCount}</span>
          </div>
          <div className="px-2.5 py-1.5 rounded-md bg-blue-50/60 border border-blue-200 flex justify-between">
            <span className="text-blue-900">Moving</span>
            <span className="font-semibold text-blue-700">{metrics.movingCount}</span>
          </div>
          <div className="px-2.5 py-1.5 rounded-md bg-red-50/60 border border-red-200 flex justify-between">
            <span className="text-red-900">Queued</span>
            <span className="font-semibold text-red-700">{metrics.queuedCount}</span>
          </div>
          <div className="px-2.5 py-1.5 rounded-md bg-emerald-50/60 border border-emerald-200 flex justify-between">
            <span className="text-emerald-900">Exited</span>
            <span className="font-semibold text-emerald-700">{metrics.evacuatedCount}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
