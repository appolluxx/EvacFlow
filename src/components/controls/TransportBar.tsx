import React from 'react';
import { Play, Pause, RotateCcw, StepForward, Flame } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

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
  const { t, lang } = useI18n();

  const playLabel = isPlaying
    ? t.pause
    : isCompleted
      ? t.replay
      : hasStarted
        ? t.resume
        : t.startSim;

  return (
    <div className="border-b border-white/[0.08] bg-[#131a2a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
      {/* Primary Transport Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!isValid}
          title={`${playLabel} (Space)`}
          className={`inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
            isPlaying
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5 fill-current shrink-0" />
              {playLabel}
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              {playLabel}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onStep}
          disabled={isPlaying || isCompleted || !isValid}
          className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap transition-colors duration-150 cursor-pointer"
          title={t.stepTitle}
        >
          <StepForward className="w-3.5 h-3.5 shrink-0" />
          {t.step}
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={!hasStarted && elapsedTimeS === 0}
          className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap transition-colors duration-150 cursor-pointer"
          title={t.resetTitle}
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          {t.reset}
        </button>

        <div className="h-4 w-px bg-white/[0.08] mx-1 hidden sm:block" />

        {/* Playback Speed */}
        <div
          className="inline-flex items-center h-8 bg-[#0b0f19] p-0.5 rounded-lg border border-white/[0.08]"
          role="group"
          aria-label={t.playbackSpeedAria}
        >
          {[1, 2, 5, 10].map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onSpeedChange(spd)}
              className={`h-full px-2 text-xs font-medium rounded-md transition-colors duration-150 tabular-nums cursor-pointer ${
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
          aria-label={t.floorViewAria}
        >
          <button
            type="button"
            onClick={() => onFloorChange(0)}
            className={`h-full px-2.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors duration-150 cursor-pointer ${
              selectedFloor === 0
                ? 'bg-[#1c253b] text-white border border-white/[0.12]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.allFloors}
          </button>
          {availableFloors.map((floor) => (
            <button
              key={floor}
              type="button"
              onClick={() => onFloorChange(floor)}
              className={`h-full px-2.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                selectedFloor === floor
                  ? 'bg-[#1c253b] text-white border border-white/[0.12]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {lang === 'th' ? `${t.floorPrefix} ${floor}` : `${t.floorPrefix} ${floor}`}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleHeatmap}
          aria-pressed={showHeatmap}
          title={t.heatmapTitle}
          className={`inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border whitespace-nowrap transition-colors duration-150 cursor-pointer ${
            showHeatmap
              ? 'bg-orange-500/15 border-orange-400/40 text-orange-300'
              : 'bg-[#1c253b] border-white/[0.08] text-slate-300 hover:bg-[#24304c]'
          }`}
        >
          <Flame className="w-3.5 h-3.5 shrink-0" />
          {t.heatmapPrefix} {showHeatmap ? t.onLabel : t.offLabel}
        </button>
      </div>

      {/* Live Timer & Evacuated Readout */}
      <div className="flex items-center gap-3 text-xs tabular-nums font-mono whitespace-nowrap">
        <div>
          <span className="text-slate-400 font-sans mr-1.5">{t.timeLabel}</span>
          <span className="font-semibold text-slate-50">{elapsedTimeS.toFixed(1)}s</span>
        </div>
        <div className="h-3.5 w-px bg-white/[0.1]" />
        <div>
          <span className="text-slate-400 font-sans mr-1.5">{t.evacuatedLabel}</span>
          <span className="font-semibold text-emerald-400">
            {evacuatedCount} / {totalOccupants}
          </span>
        </div>
      </div>
    </div>
  );
};
