import React, { useState, useRef, useEffect } from 'react';
import { BuildingData } from '../../types/graph';
import { BatchResult } from '../../types/results';
import { ScenarioType, SimulationConfig } from '../../types/scenario';
import { BatchRunner } from '../../analytics/BatchRunner';
import { Statistics } from '../../analytics/Statistics';
import { CsvExporter } from '../../utils/exportCsv';
import { SerializationUtil } from '../../utils/serialization';
import { X, Play, Download, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';

interface BatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  building: BuildingData;
  zoneAssignments: Record<string, string>;
  floorDelaysS: Record<number, number>;
  walkingSpeedMin: number;
  walkingSpeedMax: number;
  stairSpeedFactor: number;
  initialSeed: number;
  existingResults: BatchResult[];
  onApplyResults: (results: BatchResult[]) => void;
}

export const BatchModal: React.FC<BatchModalProps> = ({
  isOpen,
  onClose,
  building,
  zoneAssignments,
  floorDelaysS,
  walkingSpeedMin,
  walkingSpeedMax,
  stairSpeedFactor,
  initialSeed,
  existingResults,
  onApplyResults,
}) => {
  const [iterations, setIterations] = useState(10);
  const [baseSeed, setBaseSeed] = useState(initialSeed);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentProgress, setCurrentProgress] = useState({
    completed: 0,
    total: 30,
    text: '',
  });
  const [batchResults, setBatchResults] = useState<BatchResult[]>(existingResults);
  const workerRef = useRef<Worker | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    setBaseSeed(initialSeed);
  }, [initialSeed]);

  useEffect(() => {
    if (existingResults.length > 0) {
      setBatchResults(existingResults);
    }
  }, [existingResults]);

  // Terminate worker if modal unmounts
  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  if (!isOpen) return null;

  const runScenarioInWorker = (
    sc: ScenarioType,
    config: Partial<SimulationConfig>,
    onProgressTick: () => void
  ): Promise<BatchResult> => {
    return new Promise((resolve, reject) => {
      try {
        const worker = new Worker(
          new URL('../../workers/BatchSimulation.worker.ts', import.meta.url),
          { type: 'module' }
        );
        workerRef.current = worker;

        worker.onmessage = (e: MessageEvent) => {
          const msg = e.data;
          if (msg.type === 'PROGRESS') {
            onProgressTick();
          } else if (msg.type === 'COMPLETE') {
            worker.terminate();
            workerRef.current = null;
            resolve(msg.result as BatchResult);
          } else if (msg.type === 'ERROR') {
            worker.terminate();
            workerRef.current = null;
            reject(new Error(msg.error));
          }
        };

        worker.onerror = (err) => {
          worker.terminate();
          workerRef.current = null;
          reject(new Error(err.message || 'Worker execution failed'));
        };

        worker.postMessage({
          building,
          scenario: sc,
          iterations,
          baseSeed,
          config,
        });
      } catch {
        // Fallback to async main-thread execution if Web Worker cannot be instantiated
        setTimeout(() => {
          try {
            const res = BatchRunner.runBatchSimulation({
              building,
              scenario: sc,
              iterations,
              baseSeed,
              config,
              onProgress: onProgressTick,
            });
            resolve(res);
          } catch (err) {
            reject(err);
          }
        }, 20);
      }
    });
  };

  const handleStartBatch = async () => {
    setIsRunning(true);
    setErrorMsg(null);
    setBatchResults([]);
    cancelledRef.current = false;

    const scenarios: ScenarioType[] = ['BASELINE', 'ZONING', 'STAGGERED'];
    const totalRuns = scenarios.length * iterations;
    let overallCompleted = 0;
    const results: BatchResult[] = [];

    const simConfig: Partial<SimulationConfig> = {
      timeStepS: 0.2,
      floorDelaysS,
      zoneAssignments,
      walkingSpeedMinMps: walkingSpeedMin,
      walkingSpeedMaxMps: walkingSpeedMax,
      stairSpeedFactor,
    };

    try {
      for (const sc of scenarios) {
        if (cancelledRef.current) break;

        setCurrentProgress({
          completed: overallCompleted,
          total: totalRuns,
          text: `Running ${sc} (${iterations} iterations)...`,
        });

        const res = await runScenarioInWorker(sc, simConfig, () => {
          overallCompleted++;
          const iterInScenario = ((overallCompleted - 1) % iterations) + 1;
          setCurrentProgress({
            completed: overallCompleted,
            total: totalRuns,
            text: `Running ${sc} — iteration ${iterInScenario} of ${iterations}`,
          });
        });

        if (!cancelledRef.current) {
          results.push(res);
        }
      }

      if (!cancelledRef.current) {
        setBatchResults(results);
        onApplyResults(results);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch execution failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleCancel = () => {
    cancelledRef.current = true;
    workerRef.current?.terminate();
    workerRef.current = null;
    setIsRunning(false);
  };

  const baseline = batchResults.find((r) => r.scenario === 'BASELINE');

  const handleExportSummaryCsv = () => {
    if (batchResults.length === 0) return;
    const csv = CsvExporter.exportBatchSummaryCsv(batchResults);
    SerializationUtil.downloadFile(csv, 'evacflow_batch_summary.csv', 'text/csv');
  };

  const handleExportRawRunsCsv = () => {
    if (batchResults.length === 0) return;
    const allRuns = batchResults.flatMap((b) => b.runs);
    const csv = CsvExporter.exportRunSummaryCsv(allRuns);
    SerializationUtil.downloadFile(csv, 'evacflow_batch_raw_runs.csv', 'text/csv');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="batch-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between pb-3 border-b border-slate-200">
          <div>
            <h2 id="batch-modal-title" className="text-base font-bold text-slate-900">
              Batch Strategy Comparison (Paired Seeds)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Evaluates Baseline, Zoning, and Staggered on{' '}
              <span className="font-semibold text-slate-800">{building.metadata.name}</span> using
              identical per-seed occupant characteristics.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRunning}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <label
              htmlFor="batch-iterations-input"
              className="text-xs font-semibold text-slate-800 block mb-1.5"
            >
              Iterations per strategy
            </label>
            <input
              id="batch-iterations-input"
              type="number"
              min={1}
              max={50}
              value={iterations}
              disabled={isRunning}
              onChange={(e) => setIterations(Math.max(1, Math.min(50, Number(e.target.value) || 10)))}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-900 tabular-nums"
            />
            <span className="text-[11px] text-slate-500 mt-1 block">
              Recommended: 10 runs per strategy ({iterations * 3} total runs)
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <label
              htmlFor="batch-seed-input"
              className="text-xs font-semibold text-slate-800 block mb-1.5"
            >
              Starting Random Seed
            </label>
            <input
              id="batch-seed-input"
              type="number"
              value={baseSeed}
              disabled={isRunning}
              onChange={(e) => setBaseSeed(Number(e.target.value) || 1001)}
              className="w-full bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-900 tabular-nums"
            />
            <span className="text-[11px] text-slate-500 mt-1 block">
              Seeds used: {baseSeed} through {baseSeed + iterations - 1}
            </span>
          </div>
        </div>

        {/* Progress Indicator */}
        {isRunning && (
          <div className="space-y-2 p-4 rounded-xl bg-blue-50 border border-blue-200">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-blue-900 font-semibold">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                {currentProgress.text}
              </span>
              <span className="font-semibold text-blue-800 tabular-nums">
                {currentProgress.completed} / {currentProgress.total} runs
              </span>
            </div>
            <div className="w-full bg-blue-100 h-2 rounded-full overflow-hidden">
              <div
                className="bg-blue-600 h-full transition-all duration-200"
                style={{
                  width: `${
                    currentProgress.total > 0
                      ? (currentProgress.completed / currentProgress.total) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Results Table */}
        {batchResults.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                Comparison Results (n = {batchResults[0].iterations} runs per strategy)
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportRawRunsCsv}
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Raw Runs CSV
                </button>
                <button
                  type="button"
                  onClick={handleExportSummaryCsv}
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Summary CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2.5 px-3 font-semibold">Strategy</th>
                    <th className="py-2.5 px-3 font-semibold">Mean Time (± SD)</th>
                    <th className="py-2.5 px-3 font-semibold">vs. Baseline</th>
                    <th className="py-2.5 px-3 font-semibold">Mean Peak Density</th>
                    <th className="py-2.5 px-3 font-semibold">Mean Max Wait</th>
                    <th className="py-2.5 px-3 font-semibold">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  {batchResults.map((r) => {
                    const reduction =
                      baseline?.meanEvacuationTimeS && r.meanEvacuationTimeS
                        ? Statistics.calculateReductionPercent(
                            baseline.meanEvacuationTimeS,
                            r.meanEvacuationTimeS
                          )
                        : null;

                    return (
                      <tr key={r.scenario} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {r.scenario}
                        </td>
                        <td className="py-2.5 px-3 text-slate-800">
                          {r.meanEvacuationTimeS !== null
                            ? `${r.meanEvacuationTimeS}s ± ${r.sdEvacuationTimeS ?? 0}s`
                            : 'Incomplete'}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">
                          {r.scenario === 'BASELINE' ? (
                            <span className="text-slate-500 font-normal">Reference (0%)</span>
                          ) : reduction !== null ? (
                            <span
                              className={
                                reduction > 0.5
                                  ? 'text-emerald-700'
                                  : reduction < -0.5
                                    ? 'text-red-700'
                                    : 'text-slate-600'
                              }
                            >
                              {reduction > 0.5
                                ? `${reduction.toFixed(1)}% faster`
                                : reduction < -0.5
                                  ? `${Math.abs(reduction).toFixed(1)}% slower`
                                  : 'Similar (~0%)'}
                            </span>
                          ) : (
                            'N/A'
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-800">
                          {r.meanPeakDensityPpm2.toFixed(2)} p/m²
                        </td>
                        <td className="py-2.5 px-3 text-slate-800">{r.meanMaxWaitS}s</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              r.completedRuns === r.iterations
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {r.completedRuns}/{r.iterations}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">
              Results are conditioned on the current building graph, speeds, delays, and zone
              assignments. Lower modeled evacuation time does not independently establish
              real-world safety.
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
          {isRunning ? (
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 transition-colors"
            >
              Cancel Run
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
            >
              Close
            </button>
          )}
          <button
            type="button"
            onClick={handleStartBatch}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {batchResults.length > 0 ? 'Re-run All 3 Strategies' : 'Run All 3 Strategies'}
          </button>
        </div>
      </div>
    </div>
  );
};
