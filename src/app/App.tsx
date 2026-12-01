import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  defaultSchoolBuilding,
  DEFAULT_ZONE_ASSIGNMENTS,
  DEFAULT_FLOOR_DELAYS,
} from '../data/defaultSchoolBuilding';
import {
  building6Model,
  BUILDING6_ZONE_ASSIGNMENTS,
  BUILDING6_FLOOR_DELAYS,
} from '../data/building6Model';
import { BuildingData } from '../types/graph';
import { ScenarioType, SimulationConfig, DEFAULT_SIMULATION_CONSTANTS } from '../types/scenario';
import { SimulationMetrics, BatchResult } from '../types/results';
import { AgentSnapshot } from '../types/agent';
import { Graph } from '../engine/graph/Graph';
import { SimulationEngine } from '../engine/SimulationEngine';
import { GraphValidator } from '../engine/graph/GraphValidator';
import { BuildingCanvas } from '../components/canvas/BuildingCanvas';
import { TransportBar } from '../components/controls/TransportBar';
import { StrategyPanel } from '../components/controls/StrategyPanel';
import { AnalyticsDashboard } from '../components/dashboard/AnalyticsDashboard';
import { BatchModal } from '../components/dashboard/BatchModal';
import { SerializationUtil } from '../utils/serialization';
import { CsvExporter } from '../utils/exportCsv';
import {
  Building2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Download,
  BarChart3,
  X,
} from 'lucide-react';

export const App: React.FC = () => {
  // 1. Building Dataset Selection
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>(
    'building-6-courtyard-model'
  );
  const [customBuilding, setCustomBuilding] = useState<BuildingData | null>(null);

  const activeBuilding: BuildingData = useMemo(() => {
    if (customBuilding && selectedBuildingId === customBuilding.metadata.id) {
      return customBuilding;
    }
    if (selectedBuildingId === 'building-6-courtyard-model') {
      return building6Model;
    }
    return defaultSchoolBuilding;
  }, [selectedBuildingId, customBuilding]);

  const activeGraph = useMemo(() => new Graph(activeBuilding), [activeBuilding]);
  const availableFloors = activeBuilding.metadata.floors || [1, 2, 3];
  const availableZones = useMemo(() => activeGraph.getZones(), [activeGraph]);
  const availableStairwells = useMemo(() => activeGraph.getStairwells(), [activeGraph]);

  const [selectedFloor, setSelectedFloor] = useState<number>(0);

  // 2. Scenario & Simulation Parameters
  const [scenario, setScenario] = useState<ScenarioType>('BASELINE');
  const [seed, setSeed] = useState<number>(1001);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(2);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState<boolean>(false);
  const [batchResults, setBatchResults] = useState<BatchResult[]>([]);
  const [showValidationDetails, setShowValidationDetails] = useState<boolean>(false);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Editable Strategy Parameters
  const [zoneAssignments, setZoneAssignments] = useState<Record<string, string>>(
    BUILDING6_ZONE_ASSIGNMENTS
  );
  const [floorDelaysS, setFloorDelaysS] = useState<Record<number, number>>(
    BUILDING6_FLOOR_DELAYS
  );
  const [walkingSpeedMin, setWalkingSpeedMin] = useState<number>(
    DEFAULT_SIMULATION_CONSTANTS.DEFAULT_WALKING_SPEED_MIN_MPS
  );
  const [walkingSpeedMax, setWalkingSpeedMax] = useState<number>(
    DEFAULT_SIMULATION_CONSTANTS.DEFAULT_WALKING_SPEED_MAX_MPS
  );
  const [stairSpeedFactor, setStairSpeedFactor] = useState<number>(
    DEFAULT_SIMULATION_CONSTANTS.DEFAULT_STAIR_SPEED_FACTOR
  );
  const [configNotice, setConfigNotice] = useState<string | null>(null);

  const handleBuildingChange = (buildingId: string) => {
    setSelectedBuildingId(buildingId);
    setSelectedFloor(0);
    setBatchResults([]);
    if (buildingId === 'building-6-courtyard-model') {
      setZoneAssignments(BUILDING6_ZONE_ASSIGNMENTS);
      setFloorDelaysS(BUILDING6_FLOOR_DELAYS);
    } else if (buildingId === 'synthetic-school-3f-756') {
      setZoneAssignments(DEFAULT_ZONE_ASSIGNMENTS);
      setFloorDelaysS(DEFAULT_FLOOR_DELAYS);
    } else if (customBuilding && buildingId === customBuilding.metadata.id) {
      const g = new Graph(customBuilding);
      const zones = g.getZones();
      const stairs = g.getStairwells();
      const nextZones: Record<string, string> = {};
      zones.forEach((z, idx) => {
        if (stairs.length > 0) nextZones[z] = stairs[idx % stairs.length];
      });
      setZoneAssignments(nextZones);
      const nextDelays: Record<number, number> = {};
      (customBuilding.metadata.floors || [1, 2, 3]).forEach((f, idx) => {
        nextDelays[f] = idx * 20;
      });
      setFloorDelaysS(nextDelays);
    }
    setConfigNotice('Model switched');
  };

  useEffect(() => {
    if (selectedFloor !== 0 && !availableFloors.includes(selectedFloor)) {
      setSelectedFloor(0);
    }
  }, [availableFloors, selectedFloor]);

  useEffect(() => {
    if (!configNotice) return;
    const t = setTimeout(() => setConfigNotice(null), 2500);
    return () => clearTimeout(t);
  }, [configNotice]);

  // Building Validation
  const validation = useMemo(
    () => GraphValidator.validate(activeBuilding, { scenario, zoneAssignments }),
    [activeBuilding, scenario, zoneAssignments]
  );

  const buildConfig = useCallback(
    (): SimulationConfig => ({
      scenario,
      timeStepS: DEFAULT_SIMULATION_CONSTANTS.DEFAULT_TIME_STEP_S,
      playbackSpeed: 1,
      floorDelaysS,
      zoneAssignments,
      randomSeed: seed,
      walkingSpeedMinMps: walkingSpeedMin,
      walkingSpeedMaxMps: walkingSpeedMax,
      stairSpeedFactor,
    }),
    [
      scenario,
      floorDelaysS,
      zoneAssignments,
      seed,
      walkingSpeedMin,
      walkingSpeedMax,
      stairSpeedFactor,
    ]
  );

  // Synchronous lazy engine initialization so frame 0 renders all occupants immediately
  const engineRef = useRef<SimulationEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new SimulationEngine(activeBuilding, buildConfig());
  }
  const accumulatorRef = useRef<number>(0);
  const isFirstMountRef = useRef<boolean>(true);

  const [metrics, setMetrics] = useState<SimulationMetrics>(() =>
    engineRef.current!.getMetrics()
  );
  const [snapshots, setSnapshots] = useState<AgentSnapshot[]>(() =>
    engineRef.current!.getSnapshot()
  );
  const [timeSeries, setTimeSeries] = useState<{ timeS: number; evacuatedCount: number }[]>(
    () => [{ timeS: 0, evacuatedCount: 0 }]
  );

  const initEngine = useCallback(() => {
    const engine = new SimulationEngine(activeBuilding, buildConfig());
    engineRef.current = engine;
    accumulatorRef.current = 0;
    setMetrics(engine.getMetrics());
    setSnapshots(engine.getSnapshot());
    setTimeSeries([{ timeS: 0, evacuatedCount: 0 }]);
    setIsPlaying(false);
  }, [activeBuilding, buildConfig]);

  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    initEngine();
  }, [initEngine]);

  // Animation & Fixed Time-Step Clock Loop
  const lastFrameTimeRef = useRef<number>(performance.now());

  useEffect(() => {
    let animationFrameId: number;

    const loop = (now: number) => {
      const deltaWallClockS = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      if (isPlaying && engineRef.current && !engineRef.current.isCompleted()) {
        const simTimeDeltaS = deltaWallClockS * playbackSpeed;
        accumulatorRef.current += simTimeDeltaS;

        const timeStepS = DEFAULT_SIMULATION_CONSTANTS.DEFAULT_TIME_STEP_S;
        let stepsExecuted = 0;
        while (accumulatorRef.current >= timeStepS && stepsExecuted < 30) {
          engineRef.current.step();
          accumulatorRef.current -= timeStepS;
          stepsExecuted++;
        }

        if (stepsExecuted > 0) {
          const currentMetrics = engineRef.current.getMetrics();
          setMetrics(currentMetrics);
          setSnapshots(engineRef.current.getSnapshot());

          setTimeSeries((prev) => {
            const t = Math.round(currentMetrics.timeS * 10) / 10;
            if (prev.length === 0 || t > prev[prev.length - 1].timeS) {
              return [
                ...prev,
                { timeS: t, evacuatedCount: currentMetrics.evacuatedCount },
              ];
            }
            return prev;
          });
        }

        if (engineRef.current.isCompleted()) {
          setIsPlaying(false);
        }
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    lastFrameTimeRef.current = performance.now();
    animationFrameId = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(animationFrameId);
  }, [isPlaying, playbackSpeed]);

  // Transport Controls
  const handleTogglePlay = () => {
    if (!validation.isValid) return;
    if (engineRef.current?.isCompleted()) {
      initEngine();
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleStep = () => {
    if (!validation.isValid) return;
    if (engineRef.current && !engineRef.current.isCompleted()) {
      engineRef.current.step();
      const m = engineRef.current.getMetrics();
      setMetrics(m);
      setSnapshots(engineRef.current.getSnapshot());
      setTimeSeries((prev) => [
        ...prev,
        { timeS: Math.round(m.timeS * 10) / 10, evacuatedCount: m.evacuatedCount },
      ]);
    }
  };

  const handleReset = () => {
    initEngine();
  };

  // JSON Import / Export
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJson = () => {
    const jsonStr = SerializationUtil.exportToJson(activeBuilding);
    SerializationUtil.downloadFile(
      jsonStr,
      `${activeBuilding.metadata.id}_config.json`,
      'application/json'
    );
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = SerializationUtil.importFromJson(content);
      if (res.success && res.data) {
        setCustomBuilding(res.data);
        setSelectedBuildingId(res.data.metadata.id);
        setSelectedFloor(0);
        setBatchResults([]);
        setImportFeedback({
          type: 'success',
          message: `Imported "${res.data.metadata.name}" successfully.`,
        });
      } else {
        setImportFeedback({
          type: 'error',
          message: `Import failed: ${res.error || 'Invalid building JSON.'}`,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Non-destructive Run CSV export
  const handleExportRunCsv = () => {
    const headless = new SimulationEngine(activeBuilding, buildConfig());
    const finalRes = headless.runUntilComplete();
    const csv = CsvExporter.exportRunSummaryCsv([finalRes]);
    SerializationUtil.downloadFile(csv, `evacflow_${scenario.toLowerCase()}_run.csv`, 'text/csv');
  };

  const isCompleted = engineRef.current?.isCompleted() ?? false;
  const hasStarted = metrics.timeS > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col overflow-x-hidden">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <span className="font-bold text-base tracking-tight text-slate-900">
              EvacFlow
            </span>
            <div className="h-5 w-px bg-slate-200 hidden sm:block ml-0.5" />
          </div>

          {/* Building Selector + Validation Badge (full row on <sm, inline on sm+) */}
          <div className="order-3 sm:order-none w-full sm:w-auto flex items-center gap-2 min-w-0 sm:flex-1">
            <label htmlFor="building-model-select" className="sr-only">
              Building Model
            </label>
            <select
              id="building-model-select"
              value={selectedBuildingId}
              onChange={(e) => handleBuildingChange(e.target.value)}
              className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 truncate flex-1 sm:flex-initial sm:max-w-xs hover:bg-white transition-colors"
            >
              <option value="building-6-courtyard-model">
                Courtyard 4-Zone School (Building 6 Layout)
              </option>
              <option value="synthetic-school-3f-756">
                Standard 3-Story School (756 Occupants)
              </option>
              {customBuilding && (
                <option value={customBuilding.metadata.id}>
                  Imported: {customBuilding.metadata.name}
                </option>
              )}
            </select>

            {validation.isValid ? (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden sm:inline">Graph</span> Valid
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setShowValidationDetails((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold hover:bg-red-100 transition-colors shrink-0"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                {validation.issues.length} Issue(s)
              </button>
            )}
          </div>

          {/* Right: File & Batch Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
              title="Import building JSON"
              aria-label="Import building JSON"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Import JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImportJson}
            />

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
              title="Export building JSON"
              aria-label="Export building JSON"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Export JSON</span>
            </button>

            <button
              type="button"
              onClick={handleExportRunCsv}
              disabled={!validation.isValid}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              title="Export full scenario run metrics as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Run CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setIsBatchModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Batch Compare</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workbench */}
      <main className="max-w-[1440px] mx-auto w-full px-3 sm:px-6 py-4 sm:py-5 space-y-5 flex-1">
        {/* Import Feedback Banner */}
        {importFeedback && (
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              importFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span className="font-medium">{importFeedback.message}</span>
            <button
              type="button"
              onClick={() => setImportFeedback(null)}
              className="p-1 rounded hover:bg-black/5"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Validation Details Panel */}
        {!validation.isValid && (showValidationDetails || validation.issues.length > 0) && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2">
            <h2 className="text-xs font-bold text-red-900">
              Building Graph Validation Errors — Fix before running simulation
            </h2>
            <ul className="space-y-1 text-xs text-red-800">
              {validation.issues.map((issue, idx) => (
                <li key={idx}>
                  <span className="font-semibold">[{issue.code}]</span> {issue.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Primary Above-the-Fold Simulation Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left: Floor Plan Canvas & Docked Transport Controls */}
          <div className="lg:col-span-8 xl:col-span-9 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <TransportBar
              isPlaying={isPlaying}
              isCompleted={isCompleted}
              hasStarted={hasStarted}
              onTogglePlay={handleTogglePlay}
              onStep={handleStep}
              onReset={handleReset}
              playbackSpeed={playbackSpeed}
              onSpeedChange={setPlaybackSpeed}
              selectedFloor={selectedFloor}
              onFloorChange={setSelectedFloor}
              availableFloors={availableFloors}
              showHeatmap={showHeatmap}
              onToggleHeatmap={() => setShowHeatmap((p) => !p)}
              elapsedTimeS={metrics.timeS}
              evacuatedCount={metrics.evacuatedCount}
              totalOccupants={metrics.totalOccupants}
              isValid={validation.isValid}
            />

            <BuildingCanvas
              building={activeBuilding}
              selectedFloor={selectedFloor}
              scenario={scenario}
              showHeatmap={showHeatmap}
              snapshots={snapshots}
              segmentManager={engineRef.current?.getSegmentManager()}
            />
          </div>

          {/* Right: Strategy Configuration & Live Occupant Status */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
            <StrategyPanel
              scenario={scenario}
              onScenarioChange={(sc) => {
                setScenario(sc);
                setConfigNotice('Reset for ' + sc);
              }}
              availableZones={availableZones}
              availableStairwells={availableStairwells}
              zoneAssignments={zoneAssignments}
              onZoneAssignmentChange={(zoneId, stairwellId) => {
                setZoneAssignments((prev) => ({ ...prev, [zoneId]: stairwellId }));
                setConfigNotice('Zone updated');
              }}
              availableFloors={availableFloors}
              floorDelaysS={floorDelaysS}
              onFloorDelayChange={(floor, delayS) => {
                setFloorDelaysS((prev) => ({ ...prev, [floor]: delayS }));
                setConfigNotice('Delay updated');
              }}
              seed={seed}
              onSeedChange={(s) => {
                setSeed(s);
                setConfigNotice('Seed updated');
              }}
              walkingSpeedMin={walkingSpeedMin}
              walkingSpeedMax={walkingSpeedMax}
              stairSpeedFactor={stairSpeedFactor}
              onPhysicsChange={(minS, maxS, stairF) => {
                setWalkingSpeedMin(minS);
                setWalkingSpeedMax(maxS);
                setStairSpeedFactor(stairF);
                setConfigNotice('Speed updated');
              }}
              metrics={metrics}
              isCompleted={isCompleted}
              isPlaying={isPlaying}
              configNotice={configNotice}
            />
          </div>
        </div>

        {/* Analytics & Bottleneck Results */}
        <AnalyticsDashboard
          metrics={metrics}
          timeSeries={timeSeries}
          bottlenecks={engineRef.current?.getEdgeBottlenecks() || []}
          batchResults={batchResults}
          scenario={scenario}
          isCompleted={isCompleted}
          isPlaying={isPlaying}
          onOpenBatchModal={() => setIsBatchModalOpen(true)}
        />
      </main>

      {/* Batch Comparison Modal */}
      <BatchModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        building={activeBuilding}
        zoneAssignments={zoneAssignments}
        floorDelaysS={floorDelaysS}
        walkingSpeedMin={walkingSpeedMin}
        walkingSpeedMax={walkingSpeedMax}
        stairSpeedFactor={stairSpeedFactor}
        initialSeed={seed}
        existingResults={batchResults}
        onApplyResults={(results) => setBatchResults(results)}
      />

      {/* Honest Prototype & Synthetic Data Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            EvacFlow · Dataset:{' '}
            <strong className="font-medium text-slate-700">
              {activeBuilding.metadata.name}
            </strong>{' '}
            ({activeBuilding.metadata.source})
          </span>
          <span>
            Simplified research prototype (not empirically validated or an official emergency
            plan).
          </span>
        </div>
      </footer>
    </div>
  );
};

export default App;
