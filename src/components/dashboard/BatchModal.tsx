import React, { useState, useRef, useEffect } from 'react';
import { BuildingData } from '../../types/graph';
import { BatchResult } from '../../types/results';
import { ScenarioType, SimulationConfig } from '../../types/scenario';
import { BatchRunner } from '../../analytics/BatchRunner';
import { Statistics } from '../../analytics/Statistics';
import { CsvExporter } from '../../utils/exportCsv';
import { SerializationUtil } from '../../utils/serialization';
import { formatScenarioLabel } from '../../utils/chartUtils';
import { useI18n } from '../../i18n/I18nContext';
import { formatBuildingNameByLang, formatScenarioNameByLang } from '../../i18n/translations';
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
  const { t, lang } = useI18n();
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

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRunning) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isRunning, onClose]);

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
          text:
            lang === 'th'
              ? `กำลังรัน ${formatScenarioNameByLang(sc, lang)} (${iterations} รอบ)...`
              : `Running ${formatScenarioLabel(sc)} (${iterations} iterations)...`,
        });

        const res = await runScenarioInWorker(sc, simConfig, () => {
          overallCompleted++;
          const iterInScenario = ((overallCompleted - 1) % iterations) + 1;
          setCurrentProgress({
            completed: overallCompleted,
            total: totalRuns,
            text:
              lang === 'th'
                ? `กำลังรัน ${formatScenarioNameByLang(sc, lang)} — รอบที่ ${iterInScenario}/${iterations}`
                : `Running ${formatScenarioLabel(sc)} — iteration ${iterInScenario} of ${iterations}`,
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
  const displayBuildingName = formatBuildingNameByLang(
    building.metadata.id,
    building.metadata.name,
    lang
  );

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
      className="fixed inset-0 z-50 bg-[#0b0f19]/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="batch-modal-title"
    >
      <div className="bg-[#131a2a] border border-white/[0.1] rounded-2xl max-w-3xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2 id="batch-modal-title" className="text-base font-bold text-slate-50">
              {t.batchModalTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {lang === 'th' ? (
                <>
                  ทดสอบกลยุทธ์ Baseline, Zoning และ Staggered บน{' '}
                  <span className="font-semibold text-slate-200">{displayBuildingName}</span>{' '}
                  ด้วยคุณสมบัติผู้อพยพชุดเดียวกันทุก Seed
                </>
              ) : (
                <>
                  Evaluates Baseline, Zoning, and Staggered on{' '}
                  <span className="font-semibold text-slate-200">{displayBuildingName}</span> using
                  identical per-seed occupant characteristics.
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRunning}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-[#1c253b] hover:text-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
            aria-label={t.closeBtn}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 bg-[#0b0f19]/75 border border-white/[0.08] rounded-xl">
            <label
              htmlFor="batch-iterations-input"
              className="text-xs font-semibold text-slate-200 block mb-1.5"
            >
              {t.batchIterLabel}
            </label>
            <input
              id="batch-iterations-input"
              type="number"
              min={1}
              max={50}
              value={iterations}
              disabled={isRunning}
              onChange={(e) =>
                setIterations(Math.max(1, Math.min(50, Number(e.target.value) || 10)))
              }
              className="w-full bg-[#1c253b] border border-white/[0.1] rounded-lg px-3 py-1.5 text-sm font-semibold font-mono text-slate-50 tabular-nums"
            />
            <span className="text-[11px] text-slate-400 mt-1.5 block">
              {lang === 'th'
                ? `รันรวม ${iterations * 3} รอบจำลอง (แนะนำ: 10 รอบต่อกลยุทธ์)`
                : `Runs ${iterations * 3} total simulations (recommended: 10 per strategy)`}
            </span>
          </div>

          <div className="p-3.5 bg-[#0b0f19]/75 border border-white/[0.08] rounded-xl">
            <label
              htmlFor="batch-seed-input"
              className="text-xs font-semibold text-slate-200 block mb-1.5"
            >
              {t.batchSeedLabel}
            </label>
            <input
              id="batch-seed-input"
              type="number"
              value={baseSeed}
              disabled={isRunning}
              onChange={(e) => setBaseSeed(Number(e.target.value) || 1001)}
              className="w-full bg-[#1c253b] border border-white/[0.1] rounded-lg px-3 py-1.5 text-sm font-semibold font-mono text-slate-50 tabular-nums"
            />
            <span className="text-[11px] text-slate-400 mt-1.5 block">
              {t.seedsUsedPrefix} {baseSeed} {t.throughWord} {baseSeed + iterations - 1}
            </span>
          </div>
        </div>

        {/* Progress Indicator */}
        {isRunning && (
          <div className="space-y-2 p-4 rounded-xl bg-blue-500/10 border border-blue-400/30">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 text-blue-200 font-semibold">
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                {currentProgress.text}
              </span>
              <span className="font-semibold font-mono text-blue-200 tabular-nums">
                {currentProgress.completed} / {currentProgress.total}
              </span>
            </div>
            <div className="w-full bg-[#1c253b] h-2 rounded-full overflow-hidden">
              <div
                className="bg-blue-500 h-full transition-all duration-200"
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
          <div className="p-3 rounded-lg bg-red-500/15 border border-red-400/35 text-xs text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Results Table */}
        {batchResults.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-200">
                {lang === 'th'
                  ? `ผลลัพธ์เปรียบเทียบ (n = ${batchResults[0].iterations} รอบต่อกลยุทธ์)`
                  : `Comparison Results (n = ${batchResults[0].iterations} runs per strategy)`}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportRawRunsCsv}
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-[#1c253b] hover:bg-[#24304c] text-slate-200 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.rawRunsCsv}
                </button>
                <button
                  type="button"
                  onClick={handleExportSummaryCsv}
                  className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-[#1c253b] hover:bg-[#24304c] text-slate-200 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.summaryCsv}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-white/[0.08] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#1c253b] text-slate-300 border-b border-white/[0.08]">
                    <th className="py-2.5 px-3 font-semibold">{t.strategyCol}</th>
                    <th className="py-2.5 px-3 font-semibold">{t.meanTimeSdCol}</th>
                    <th className="py-2.5 px-3 font-semibold">{t.vsBaselineCol}</th>
                    <th className="py-2.5 px-3 font-semibold">{t.meanPeakDensityCol}</th>
                    <th className="py-2.5 px-3 font-semibold">{t.meanMaxWaitCol}</th>
                    <th className="py-2.5 px-3 font-semibold">{t.completedCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08] tabular-nums">
                  {batchResults.map((r) => {
                    const reduction =
                      baseline?.meanEvacuationTimeS && r.meanEvacuationTimeS
                        ? Statistics.calculateReductionPercent(
                            baseline.meanEvacuationTimeS,
                            r.meanEvacuationTimeS
                          )
                        : null;

                    return (
                      <tr key={r.scenario} className="hover:bg-[#1c253b]/60 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-slate-100">
                          {formatScenarioNameByLang(r.scenario, lang)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-200 font-mono">
                          {r.meanEvacuationTimeS !== null
                            ? `${r.meanEvacuationTimeS}s ± ${r.sdEvacuationTimeS ?? 0}s`
                            : t.incompleteText}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">
                          {r.scenario === 'BASELINE' ? (
                            <span className="text-slate-400 font-normal">
                              {t.referenceText} (0%)
                            </span>
                          ) : reduction !== null ? (
                            <span
                              className={
                                reduction > 0.5
                                  ? 'text-emerald-400'
                                  : reduction < -0.5
                                    ? 'text-red-400'
                                    : 'text-slate-300'
                              }
                            >
                              {reduction > 0.5
                                ? `${reduction.toFixed(1)}% ${t.fasterWord}`
                                : reduction < -0.5
                                  ? `${Math.abs(reduction).toFixed(1)}% ${t.slowerWord}`
                                  : t.similarWord}
                            </span>
                          ) : (
                            'N/A'
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-200 font-mono">
                          {r.meanPeakDensityPpm2.toFixed(2)}{' '}
                          {lang === 'th' ? 'คน/ตร.ม.' : 'p/m²'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-200 font-mono">
                          {r.meanMaxWaitS}s
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 font-medium font-mono ${
                              r.completedRuns === r.iterations
                                ? 'text-emerald-400'
                                : 'text-amber-400'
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
            <p className="text-[11px] text-slate-400 leading-relaxed">{t.batchCaveat}</p>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/[0.08]">
          {isRunning ? (
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-red-400/35 bg-red-500/15 hover:bg-red-500/25 text-red-200 transition-colors cursor-pointer"
            >
              {t.cancelRun}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-white/[0.08] bg-[#1c253b] hover:bg-[#24304c] text-slate-200 transition-colors cursor-pointer"
            >
              {t.closeBtn}
            </button>
          )}
          <button
            type="button"
            onClick={handleStartBatch}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {batchResults.length > 0 ? t.rerunAll3 : t.runAll3}
          </button>
        </div>
      </div>
    </div>
  );
};
