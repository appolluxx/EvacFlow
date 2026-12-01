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
    <div className="border-b border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      {/* Left: Transport Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!isValid}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
            isPlaying
              ? 'bg-amber-600 hover:bg-amber-700 text-white'
              : 'bg-blue-600 hover:bg-blue-700 text-white'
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
          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Advance 0.1 seconds"
        >
          <StepForward className="w-3.5 h-3.5" />
          Step
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={!hasStarted && elapsedTimeS === 0}
          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Reset simulation back to t = 0.0s"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>

        <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />

        {/* Playback Speed */}
        <div
          className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200"
          role="group"
          aria-label="Playback speed"
        >
          {[1, 2, 5, 10].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onSpeedChange(spd)}
              className={`px-2 py-1 text-xs font-medium rounded-md transition-colors tabular-nums ${
                playbackSpeed === spd
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {spd}x
            </button>
          ))}
        </div>
      </div>

      {/* Middle: Floor Switcher & Heatmap Toggle */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200"
          role="group"
          aria-label="Floor view"
        >
          <button
            type="button"
            onClick={() => onFloorChange(0)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              selectedFloor === 0
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Floors
          </button>
          {availableFloors.map((floor) => (
            <button
              key={floor}
              type="button"
              onClick={() => onFloorChange(floor)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                selectedFloor === floor
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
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
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            showHeatmap
              ? 'bg-orange-50 border-orange-300 text-orange-800'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          Heatmap {showHeatmap ? 'On' : 'Off'}
        </button>
      </div>

      {/* Right: Compact Live Timer & Progress */}
      <div className="flex items-center gap-3 text-xs tabular-nums">
        <div className="text-right">
          <span className="text-slate-500 mr-1.5">Time:</span>
          <span className="font-semibold text-slate-900">{elapsedTimeS.toFixed(1)}s</span>
        </div>
        <div className="h-4 w-px bg-slate-200" />
        <div>
          <span className="text-slate-500 mr-1.5">Evacuated:</span>
          <span className="font-semibold text-emerald-700">
            {evacuatedCount} / {totalOccupants}
          </span>
        </div>
      </div>
    </div>
  );
};
