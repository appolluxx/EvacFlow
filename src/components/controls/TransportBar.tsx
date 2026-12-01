import React from 'react';
import { Play, Pause, RotateCcw, StepForward, Flame } from 'lucide-react';

interface TransportBarProps {
  isPlaying: boolean;
  isCompleted: boolean;
  hasStarted: boolean;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  playbackSpeed: number;
  onSpeedChange: (speed: number) => void;
  selectedFloor: number;
  onFloorChange: (floor: number) => void;
  availableFloors: number[];
  showHeatmap: boolean;
  onToggleHeatmap: () => void;
  elapsedTimeS: number;
  evacuatedCount: number;
  totalOccupants: number;
  isValid: boolean;
}

export const TransportBar: React.FC<TransportBarProps> = ({
  isPlaying,
  isCompleted,
  hasStarted,
  onTogglePlay,
  onStep,
  onReset,
  playbackSpeed,
  onSpeedChange,
  selectedFloor,
  onFloorChange,
  availableFloors,
  showHeatmap,
  onToggleHeatmap,
  elapsedTimeS,
  evacuatedCount,
  totalOccupants,
  isValid,
}) => {
  const playLabel = isPlaying
    ? 'Pause'
    : isCompleted
      ? 'Replay'
      : hasStarted
        ? 'Resume'
        : 'Start Simulation';

  return (
    <div className="border-b border-white/[0.08] bg-[#131a2a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
      {/* Primary Transport Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!isValid}
          title={`${playLabel} (Space)`}
          className={`inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-semibold rounded-lg transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed ${
            isPlaying
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5 fill-current" />
              {playLabel}
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              {playLabel}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onStep}
          disabled={isPlaying || isCompleted || !isValid}
          className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150"
          title="Advance 0.1 seconds"
        >
          <StepForward className="w-3.5 h-3.5" />
          Step
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={!hasStarted && elapsedTimeS === 0}
          className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150"
          title="Reset simulation to t = 0.0s (R)"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>

        <div className="h-4 w-px bg-white/[0.08] mx-1 hidden sm:block" />

        {/* Playback Speed */}
        <div
          className="inline-flex items-center h-8 bg-[#0b0f19] p-0.5 rounded-lg border border-white/[0.08]"
          role="group"
          aria-label="Playback speed"
        >
          {[1, 2, 5, 10].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onSpeedChange(spd)}
              className={`h-full px-2 text-xs font-medium rounded-md transition-colors duration-150 tabular-nums ${
                playbackSpeed === spd
                  ? 'bg-[#1c253b] text-white border border-white/[0.12]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>

      {/* Floor Switcher & Heatmap Toggle */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex items-center h-8 bg-[#0b0f19] p-0.5 rounded-lg border border-white/[0.08]"
          role="group"
          aria-label="Floor view"
        >
          <button
            type="button"
            onClick={() => onFloorChange(0)}
            className={`h-full px-2.5 text-xs font-medium rounded-md transition-colors duration-150 ${
              selectedFloor === 0
                ? 'bg-[#1c253b] text-white border border-white/[0.12]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All Floors
          </button>
          {availableFloors.map((floor) => (
            <button
              key={floor}
              type="button"
              onClick={() => onFloorChange(floor)}
              className={`h-full px-2.5 text-xs font-medium rounded-md transition-colors duration-150 ${
                selectedFloor === floor
                  ? 'bg-[#1c253b] text-white border border-white/[0.12]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Fl. {floor}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleHeatmap}
          aria-pressed={showHeatmap}
          title="Toggle density heatmap (H)"
          className={`inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border transition-colors duration-150 ${
            showHeatmap
              ? 'bg-orange-500/15 border-orange-400/40 text-orange-300'
              : 'bg-[#1c253b] border-white/[0.08] text-slate-300 hover:bg-[#24304c]'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          Heatmap {showHeatmap ? 'On' : 'Off'}
        </button>
      </div>

      {/* Live Timer & Evacuated Readout */}
      <div className="flex items-center gap-3 text-xs tabular-nums font-mono">
        <div>
          <span className="text-slate-400 font-sans mr-1.5">Time:</span>
          <span className="font-semibold text-slate-50">{elapsedTimeS.toFixed(1)}s</span>
        </div>
        <div className="h-3.5 w-px bg-white/[0.1]" />
        <div>
          <span className="text-slate-400 font-sans mr-1.5">Evacuated:</span>
          <span className="font-semibold text-emerald-400">
            {evacuatedCount} / {totalOccupants}
          </span>
        </div>
      </div>
    </div>
  );
};
