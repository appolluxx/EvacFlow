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
import {
  SimulationMetrics,
  BatchResult,
  OptimizationReport,
  OptimizationCandidate,
} from '../types/results';
import { AgentSnapshot } from '../types/agent';
import { Graph } from '../engine/graph/Graph';
import { SimulationEngine } from '../engine/SimulationEngine';
import { GraphValidator } from '../engine/graph/GraphValidator';
import { EvacuationOptimizer } from '../analytics/EvacuationOptimizer';
import { BuildingCanvas } from '../components/canvas/BuildingCanvas';
import { TransportBar } from '../components/controls/TransportBar';
import { StrategyPanel } from '../components/controls/StrategyPanel';
import { AnalyticsDashboard } from '../components/dashboard/AnalyticsDashboard';
import { BatchModal } from '../components/dashboard/BatchModal';
import { SerializationUtil } from '../utils/serialization';
import { CsvExporter } from '../utils/exportCsv';
import { useI18n } from '../i18n/I18nContext';
import {
  formatBuildingNameByLang,
  formatScenarioNameByLang,
  formatOptimizerCandidateCopy,
} from '../i18n/translations';
import {
  Building2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Download,
  FileSpreadsheet,
  BarChart3,
  Sparkles,
  X,
} from 'lucide-react';

export const App: React.FC = () => {
  const { lang, setLang, t } = useI18n();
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
  const [highlightedEdgeId, setHighlightedEdgeId] = useState<string | null>(null);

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
    buildingName?: string;
    errorDetail?: string;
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
  const [roomStairAssignments, setRoomStairAssignments] = useState<Record<string, string>>({});
  const [roomExitAssignments, setRoomExitAssignments] = useState<Record<string, string>>({});
  const [roomDelaysS, setRoomDelaysS] = useState<Record<string, number>>({});
  const [appliedPlanCandidate, setAppliedPlanCandidate] = useState<OptimizationCandidate | null>(
    null
  );

  // Least-Bottleneck Optimizer State
  const [optimizationReport, setOptimizationReport] = useState<OptimizationReport | null>(null);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [optimizerProgress, setOptimizerProgress] = useState<{
    completed: number;
    total: number;
    label: string;
  }>({ completed: 0, total: 10, label: '' });
  const [optimizerError, setOptimizerError] = useState<string | null>(null);
  const optimizerWorkerRef = useRef<Worker | null>(null);

  const [configNotice, setConfigNotice] = useState<string | null>(null);

  const canvasSectionRef = useRef<HTMLDivElement | null>(null);
  const pendingAutoPlayRef = useRef<boolean>(false);

  const clearAppliedOverrides = useCallback(() => {
    setRoomStairAssignments({});
    setRoomExitAssignments({});
    setRoomDelaysS({});
    setAppliedPlanCandidate(null);
  }, []);

  const handleBuildingChange = (buildingId: string) => {
    optimizerWorkerRef.current?.terminate();
    optimizerWorkerRef.current = null;
    setIsOptimizing(false);
    setOptimizationReport(null);
    setOptimizerError(null);
    clearAppliedOverrides();
    setSelectedBuildingId(buildingId);
    setSelectedFloor(0);
    setHighlightedEdgeId(null);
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
    setConfigNotice(t.modelSwitched);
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

  // NOTE: Exclude playbackSpeed so toggling 1x/2x/5x/10x mid-run never resets the engine
  const buildConfig = useCallback(
    (): SimulationConfig => ({
      scenario,
      timeStepS: DEFAULT_SIMULATION_CONSTANTS.DEFAULT_TIME_STEP_S,
      playbackSpeed: 1,
      floorDelaysS,
      zoneAssignments,
      roomStairAssignments:
        Object.keys(roomStairAssignments).length > 0 ? roomStairAssignments : undefined,
      roomExitAssignments:
        Object.keys(roomExitAssignments).length > 0 ? roomExitAssignments : undefined,
      roomDelaysS: Object.keys(roomDelaysS).length > 0 ? roomDelaysS : undefined,
      randomSeed: seed,
      walkingSpeedMinMps: walkingSpeedMin,
      walkingSpeedMaxMps: walkingSpeedMax,
      stairSpeedFactor,
    }),
    [
      scenario,
      floorDelaysS,
      zoneAssignments,
      roomStairAssignments,
      roomExitAssignments,
      roomDelaysS,
      seed,
      walkingSpeedMin,
      walkingSpeedMax,
      stairSpeedFactor,
    ]
  );

  // Synchronous lazy engine initialization so Frame 0 immediately shows all occupants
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
    setHighlightedEdgeId(null);
    const shouldAutoPlay = pendingAutoPlayRef.current;
    pendingAutoPlayRef.current = false;
    setIsPlaying(shouldAutoPlay);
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
  const handleTogglePlay = useCallback(() => {
    if (!validation.isValid) return;
    if (engineRef.current?.isCompleted()) {
      initEngine();
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  }, [validation.isValid, initEngine]);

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

  const handleReset = useCallback(() => {
    initEngine();
  }, [initEngine]);

  // Global Keyboard Shortcuts (Space: Play/Pause, R: Reset, H: Heatmap)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isBatchModalOpen) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (
        tag === 'INPUT' ||
        tag === 'SELECT' ||
        tag === 'TEXTAREA' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setShowHeatmap((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBatchModalOpen, handleTogglePlay, handleReset]);

  // Signature Bottleneck-to-Canvas Inspection
  const handleSelectBottleneck = useCallback(
    (edgeId: string) => {
      setHighlightedEdgeId((prev) => {
        if (prev === edgeId) return null;
        const edge = activeGraph.getEdge(edgeId);
        if (edge) {
          const u = activeGraph.getNode(edge.from);
          const v = activeGraph.getNode(edge.to);
          if (u && v) {
            setSelectedFloor(u.floor === v.floor ? u.floor : 0);
          }
        }
        canvasSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return edgeId;
      });
    },
    [activeGraph]
  );

  // Clean up optimizer worker if unmounted
  useEffect(() => {
    return () => {
      optimizerWorkerRef.current?.terminate();
    };
  }, []);

  const handleRunOptimizer = useCallback(() => {
    if (!validation.isValid || isOptimizing) return;

    setIsOptimizing(true);
    setOptimizerError(null);
    setOptimizerProgress({
      completed: 0,
      total: 10,
      label: lang === 'th' ? 'กำลังเริ่มค้นหาเส้นทางอพยพ...' : 'Initializing escape search...',
    });
    document
      .getElementById('bottleneck-optimizer-section')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    const baseConfig = buildConfig();

    try {
      const worker = new Worker(new URL('../workers/Optimizer.worker.ts', import.meta.url), {
        type: 'module',
      });
      optimizerWorkerRef.current = worker;

      worker.onmessage = (e: MessageEvent) => {
        const msg = e.data;
        if (msg.type === 'PROGRESS') {
          setOptimizerProgress(msg.progress);
        } else if (msg.type === 'COMPLETE') {
          worker.terminate();
          optimizerWorkerRef.current = null;
          setOptimizationReport(msg.report as OptimizationReport);
          setIsOptimizing(false);
        } else if (msg.type === 'ERROR') {
          worker.terminate();
          optimizerWorkerRef.current = null;
          setOptimizerError(
            msg.error || (lang === 'th' ? 'การประมวลผลล้มเหลว' : 'Optimization failed.')
          );
          setIsOptimizing(false);
        }
      };

      worker.onerror = (err) => {
        worker.terminate();
        optimizerWorkerRef.current = null;
        setOptimizerError(
          err.message || (lang === 'th' ? 'Worker ประมวลผลล้มเหลว' : 'Optimizer worker failed.')
        );
        setIsOptimizing(false);
      };

      worker.postMessage({
        building: activeBuilding,
        baseConfig,
        seed,
      });
    } catch {
      setTimeout(() => {
        try {
          const res = EvacuationOptimizer.optimize({
            building: activeBuilding,
            baseConfig,
            seed,
            onProgress: (p) => setOptimizerProgress(p),
          });
          setOptimizationReport(res);
        } catch (err) {
          setOptimizerError(
            err instanceof Error
              ? err.message
              : lang === 'th'
                ? 'การประมวลผลล้มเหลว'
                : 'Optimization failed.'
          );
        } finally {
          setIsOptimizing(false);
        }
      }, 20);
    }
  }, [validation.isValid, isOptimizing, buildConfig, activeBuilding, seed, lang]);

  const handleApplyCandidate = useCallback(
    (candidate: OptimizationCandidate, autoPlay: boolean) => {
      pendingAutoPlayRef.current = autoPlay;
      setScenario(candidate.scenario);
      setFloorDelaysS(candidate.floorDelaysS);
      setZoneAssignments(candidate.zoneAssignments);
      setRoomStairAssignments(candidate.roomStairAssignments);
      setRoomExitAssignments(candidate.roomExitAssignments);
      setRoomDelaysS(candidate.roomDelaysS);
      setAppliedPlanCandidate(candidate);
      setConfigNotice(t.optimalPlanApplied);
      canvasSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    [t.optimalPlanApplied]
  );

  const handleClearAppliedPlan = useCallback(() => {
    clearAppliedOverrides();
    setScenario('BASELINE');
    setConfigNotice(t.defaultPlanRestored);
  }, [clearAppliedOverrides, t.defaultPlanRestored]);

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
        optimizerWorkerRef.current?.terminate();
        optimizerWorkerRef.current = null;
        setIsOptimizing(false);
        setOptimizationReport(null);
        setOptimizerError(null);
        clearAppliedOverrides();
        setCustomBuilding(res.data);
        setSelectedBuildingId(res.data.metadata.id);
        setSelectedFloor(0);
        setHighlightedEdgeId(null);
        setBatchResults([]);
        setImportFeedback({
          type: 'success',
          buildingName: res.data.metadata.name,
        });
      } else {
        setImportFeedback({
          type: 'error',
          errorDetail: res.error,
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
  const appliedPlanDisplayName = appliedPlanCandidate
    ? formatOptimizerCandidateCopy(appliedPlanCandidate, lang).name
    : null;

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-50 flex flex-col overflow-x-hidden">
      {/* Top Bar */}
      <header className="bg-[#131a2a] border-b border-white/[0.08] sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2">
          {/* Brand */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-600/20 border border-blue-400/35 text-blue-300 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm sm:text-base tracking-tight text-slate-50">
              EvacFlow
            </span>
            <div className="h-5 w-px bg-white/[0.1] hidden sm:block ml-0.5" />
          </div>

          {/* Building Selector + Validation Badge */}
          <div className="order-3 sm:order-none w-full sm:w-auto flex items-center gap-2 min-w-0 sm:flex-1">
            <label htmlFor="building-model-select" className="sr-only">
              {t.buildingModelAria}
            </label>
            <select
              id="building-model-select"
              value={selectedBuildingId}
              onChange={(e) => handleBuildingChange(e.target.value)}
              className="bg-[#0b0f19] border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-100 truncate flex-1 sm:flex-initial sm:max-w-xs hover:bg-[#1c253b] transition-colors cursor-pointer"
            >
              <option value="building-6-courtyard-model">{t.optBuilding6}</option>
              <option value="synthetic-school-3f-756">{t.optDefaultSchool}</option>
              {customBuilding && (
                <option value={customBuilding.metadata.id}>
                  {t.importedPrefix} {customBuilding.metadata.name}
                </option>
              )}
            </select>

            {validation.isValid ? (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-medium shrink-0 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">{t.graphLabel}</span> {t.validText}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setShowValidationDetails((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-red-500/15 border border-red-400/35 text-red-200 text-xs font-semibold hover:bg-red-500/25 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              >
                <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                {validation.issues.length} {t.issuesCountSuffix}
              </button>
            )}
          </div>

          {/* Right: File & Batch Actions + Language Switcher */}
          <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-1.5 py-1.5 sm:px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              title={t.importJsonTitle}
              aria-label={t.importJsonTitle}
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.importJson}</span>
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
              className="inline-flex items-center gap-1.5 px-1.5 py-1.5 sm:px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              title={t.exportJsonTitle}
              aria-label={t.exportJsonTitle}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.exportJson}</span>
            </button>

            <button
              type="button"
              onClick={handleExportRunCsv}
              disabled={!validation.isValid}
              className="inline-flex items-center gap-1.5 px-1.5 py-1.5 sm:px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] hover:text-white disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              title={t.runCsvTitle}
              aria-label={t.runCsvTitle}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.runCsv}</span>
            </button>

            <button
              type="button"
              onClick={handleRunOptimizer}
              disabled={!validation.isValid || isOptimizing}
              className="inline-flex items-center gap-1.5 px-1.5 py-1.5 sm:px-2.5 text-xs font-medium rounded-lg border border-emerald-400/35 bg-emerald-600/15 text-emerald-200 hover:bg-emerald-600/25 hover:text-white disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              title={t.optimizeBtnTitle}
              aria-label={t.optimizeBtnTitle}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.optimizeBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsBatchModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-1.5 py-1.5 sm:px-2.5 text-xs font-semibold rounded-lg border border-blue-400/35 bg-blue-600/20 text-blue-200 hover:bg-blue-600/30 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              title={t.batchCompareTitle}
              aria-label={t.batchCompareTitle}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.batchCompare}</span>
            </button>

            {/* EN / ไทย Language Toggle */}
            <div
              role="group"
              aria-label="Language toggle"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#0b0f19] border border-white/[0.08] shrink-0"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('th')}
                aria-pressed={lang === 'th'}
                className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  lang === 'th'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                ไทย
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Workbench */}
      <main className="max-w-[1440px] mx-auto w-full px-4 sm:px-6 py-3.5 space-y-3.5 flex-1">
        {/* Import Feedback Banner */}
        {importFeedback && (
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              importFeedback.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : 'bg-red-500/15 border-red-400/35 text-red-200'
            }`}
          >
            <span className="font-medium">
              {importFeedback.type === 'success'
                ? lang === 'th'
                  ? `นำเข้า "${importFeedback.buildingName}" สำเร็จแล้ว`
                  : `Imported "${importFeedback.buildingName}" successfully.`
                : lang === 'th'
                  ? `นำเข้าไม่สำเร็จ: ${importFeedback.errorDetail || t.importFailedDefault}`
                  : `Import failed: ${importFeedback.errorDetail || t.importFailedDefault}`}
            </span>
            <button
              type="button"
              onClick={() => setImportFeedback(null)}
              className="p-1 rounded hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={t.dismissNotice}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Validation Details Panel */}
        {!validation.isValid && (showValidationDetails || validation.issues.length > 0) && (
          <div className="bg-red-500/10 border border-red-400/35 rounded-xl p-4 space-y-2">
            <h2 className="text-xs font-bold text-red-200">{t.validationErrTitle}</h2>
            <ul className="space-y-1 text-xs text-red-300">
              {validation.issues.map((issue, idx) => (
                <li key={idx}>
                  <span className="font-semibold">[{issue.code}]</span> {issue.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Primary Above-the-Fold Simulation Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: Floor Plan Canvas & Docked Transport Controls */}
          <div
            ref={canvasSectionRef}
            className="lg:col-span-8 xl:col-span-9 bg-[#131a2a] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col"
          >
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
              highlightedEdgeId={highlightedEdgeId}
              onClearHighlight={() => setHighlightedEdgeId(null)}
              roomStairAssignments={roomStairAssignments}
              roomDelaysS={roomDelaysS}
              activePlanLabel={appliedPlanDisplayName}
            />
          </div>

          {/* Right: Strategy Configuration & Live Occupant Status */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col">
            <StrategyPanel
              scenario={scenario}
              onScenarioChange={(sc) => {
                clearAppliedOverrides();
                setScenario(sc);
                setHighlightedEdgeId(null);
                const label = formatScenarioNameByLang(sc, lang);
                setConfigNotice(lang === 'th' ? `รีเซ็ต: ${label}` : `Reset for ${label}`);
              }}
              availableZones={availableZones}
              availableStairwells={availableStairwells}
              zoneAssignments={zoneAssignments}
              onZoneAssignmentChange={(zoneId, stairwellId) => {
                clearAppliedOverrides();
                setZoneAssignments((prev) => ({ ...prev, [zoneId]: stairwellId }));
                setConfigNotice(t.zoneUpdated);
              }}
              availableFloors={availableFloors}
              floorDelaysS={floorDelaysS}
              onFloorDelayChange={(floor, delayS) => {
                clearAppliedOverrides();
                setFloorDelaysS((prev) => ({ ...prev, [floor]: delayS }));
                setConfigNotice(t.delayUpdated);
              }}
              seed={seed}
              onSeedChange={(s) => {
                setSeed(s);
                setConfigNotice(t.seedUpdated);
              }}
              walkingSpeedMin={walkingSpeedMin}
              walkingSpeedMax={walkingSpeedMax}
              stairSpeedFactor={stairSpeedFactor}
              onPhysicsChange={(minS, maxS, stairF) => {
                setWalkingSpeedMin(minS);
                setWalkingSpeedMax(maxS);
                setStairSpeedFactor(stairF);
                setConfigNotice(t.speedUpdated);
              }}
              metrics={metrics}
              isCompleted={isCompleted}
              isPlaying={isPlaying}
              configNotice={configNotice}
              appliedPlanName={appliedPlanDisplayName}
              hasCustomRoomWaves={Object.keys(roomDelaysS).length > 0}
              onClearAppliedPlan={handleClearAppliedPlan}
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
          highlightedEdgeId={highlightedEdgeId}
          onHighlightEdge={setHighlightedEdgeId}
          onSelectBottleneck={handleSelectBottleneck}
          optimizationReport={optimizationReport}
          isOptimizing={isOptimizing}
          optimizerProgress={optimizerProgress}
          optimizerError={optimizerError}
          appliedCandidateId={appliedPlanCandidate?.id ?? null}
          onRunOptimizer={handleRunOptimizer}
          onApplyCandidate={handleApplyCandidate}
          onClearAppliedPlan={handleClearAppliedPlan}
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
      <footer className="border-t border-white/[0.08] bg-[#131a2a] mt-4">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            EvacFlow · {t.footerDataset}{' '}
            <strong className="font-medium text-slate-200">
              {formatBuildingNameByLang(activeBuilding.metadata.id, activeBuilding.metadata.name, lang)}
            </strong>{' '}
            ({activeBuilding.metadata.source})
          </span>
          <span>{t.footerDisclaimer}</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
