import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  OptimizationCandidate,
  OptimizationReport,
  BottleneckComparisonItem,
} from '../../types/results';
import { computeReadableTimeTicks } from '../../utils/chartUtils';
import { CsvExporter } from '../../utils/exportCsv';
import { SerializationUtil } from '../../utils/serialization';
import { useI18n } from '../../i18n/I18nContext';
import {
  formatOptimizerCandidateCopy,
  formatTargetLabelByLang,
  formatRoomLabelByLang,
  formatEdgeLabelByLang,
  formatDiffStatusLabel,
} from '../../i18n/translations';
import {
  Sparkles,
  Play,
  Download,
  FileJson,
  CheckCircle2,
  Loader2,
  RotateCcw,
  ArrowRight,
  Crosshair,
  AlertTriangle,
} from 'lucide-react';

interface OptimizationPanelProps {
  report: OptimizationReport | null;
  isOptimizing: boolean;
  progress: { completed: number; total: number; label: string };
  errorMsg: string | null;
  isSimCompleted: boolean;
  hasActiveRunData: boolean;
  currentMetricsSummary: {
    peakDensityPpm2: number;
    maxWaitS: number;
    congestedCount: number;
  };
  appliedCandidateId: string | null;
  onRunOptimizer: () => void;
  onApplyCandidate: (candidate: OptimizationCandidate, autoPlay: boolean) => void;
  onClearAppliedPlan: () => void;
  highlightedEdgeId?: string | null;
  onHighlightEdge?: (edgeId: string | null) => void;
  onSelectBottleneck?: (edgeId: string) => void;
}

type InspectorTab = 'action-plan' | 'bottlenecks' | 'candidates';

function getDiffBadgeClass(status: BottleneckComparisonItem['status']): string {
  switch (status) {
    case 'RESOLVED':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35';
    case 'RELIEVED':
      return 'bg-sky-500/15 text-sky-300 border-sky-400/35';
    case 'IMPROVED':
      return 'bg-amber-500/15 text-amber-300 border-amber-400/35';
    default:
      return 'bg-slate-700/40 text-slate-300 border-white/[0.12]';
  }
}

export const OptimizationPanel: React.FC<OptimizationPanelProps> = ({
  report,
  isOptimizing,
  progress,
  errorMsg,
  isSimCompleted,
  hasActiveRunData,
  currentMetricsSummary,
  appliedCandidateId,
  onRunOptimizer,
  onApplyCandidate,
  onClearAppliedPlan,
  highlightedEdgeId = null,
  onHighlightEdge,
  onSelectBottleneck,
}) => {
  const { t, lang } = useI18n();
  const [activeTab, setActiveTab] = useState<InspectorTab>('action-plan');
  const [onlyRerouted, setOnlyRerouted] = useState(false);

  const comparisonCurve = useMemo(() => {
    if (!report) return [];
    const baseMap = new Map<number, number>();
    const recMap = new Map<number, number>();

    report.baseline.timeSeries.forEach((pt) => baseMap.set(Math.round(pt.timeS), pt.evacuatedCount));
    report.recommended.timeSeries.forEach((pt) => recMap.set(Math.round(pt.timeS), pt.evacuatedCount));

    const maxT = Math.max(
      Math.ceil(report.baseline.totalEvacuationTimeS ?? 0),
      Math.ceil(report.recommended.totalEvacuationTimeS ?? 0),
      1
    );
    const step = Math.max(2, Math.ceil(maxT / 80));
    const points: { timeS: number; baseline: number; optimized: number }[] = [];

    let lastBase = 0;
    let lastRec = 0;

    for (let tStep = 0; tStep <= maxT; tStep += step) {
      for (const [k, v] of baseMap.entries()) {
        if (k <= tStep && v > lastBase) lastBase = v;
      }
      for (const [k, v] of recMap.entries()) {
        if (k <= tStep && v > lastRec) lastRec = v;
      }
      points.push({ timeS: tStep, baseline: lastBase, optimized: lastRec });
    }
    const total = report.totalOccupants;
    if (points.length === 0 || points[points.length - 1].timeS < maxT) {
      points.push({
        timeS: maxT,
        baseline: report.baseline.completed ? total : lastBase,
        optimized: report.recommended.completed ? total : lastRec,
      });
    }
    return points;
  }, [report]);

  const maxCurveTime =
    comparisonCurve.length > 0 ? comparisonCurve[comparisonCurve.length - 1].timeS : 0;
  const curveXTicks = useMemo(() => computeReadableTimeTicks(maxCurveTime), [maxCurveTime]);

  const filteredInstructions = useMemo(() => {
    if (!report) return [];
    if (onlyRerouted) {
      return report.roomInstructions.filter((r) => r.changedRoute);
    }
    return report.roomInstructions;
  }, [report, onlyRerouted]);

  const reroutedCount = useMemo(
    () => (report ? report.roomInstructions.filter((r) => r.changedRoute).length : 0),
    [report]
  );

  const handleExportPlanCsv = () => {
    if (!report) return;
    const csv = CsvExporter.exportOptimizationPlanCsv(report);
    SerializationUtil.downloadFile(csv, 'evacflow_optimal_escape_plan.csv', 'text/csv');
  };

  const handleExportReportJson = () => {
    if (!report) return;
    SerializationUtil.downloadFile(
      JSON.stringify(report, null, 2),
      'evacflow_optimization_report.json',
      'application/json'
    );
  };

  const isRecommendedApplied =
    Boolean(report) && appliedCandidateId === report?.recommended.id;
  const densityUnitShort = lang === 'th' ? 'คน/ตร.ม.' : 'p/m²';

  const winnerCopy = report
    ? formatOptimizerCandidateCopy(report.recommended, lang)
    : { name: '', description: '' };

  return (
    <div
      id="bottleneck-optimizer-section"
      className="bg-[#131a2a] border border-white/[0.08] rounded-xl p-4 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-100">{t.optimizerTitle}</h3>
            {appliedCandidateId && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold">
                <CheckCircle2 className="w-3 h-3" />
                {t.activeOnMapBtn}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">{t.optimizerSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {appliedCandidateId && (
            <button
              type="button"
              onClick={onClearAppliedPlan}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] hover:bg-[#24304c] text-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.restoreDefaultPlan}
            </button>
          )}

          {report && !isOptimizing && (
            <>
              <button
                type="button"
                onClick={handleExportPlanCsv}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] hover:bg-[#24304c] text-slate-200 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {t.planCsvBtn}
              </button>
              <button
                type="button"
                onClick={handleExportReportJson}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#1c253b] hover:bg-[#24304c] text-slate-200 transition-colors cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5" />
                {t.reportJsonBtn}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onRunOptimizer}
            disabled={isOptimizing}
            className="inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors cursor-pointer"
          >
            {isOptimizing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {isOptimizing
              ? t.optimizingLabel
              : report
                ? t.rerunOptimizerBtn
                : t.findOptimalBtn}
          </button>
        </div>
      </div>

      {/* Live Progress State */}
      {isOptimizing && (
        <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-400/30 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-semibold text-blue-200">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400 shrink-0" />
              <span className="truncate">
                {progress.label ||
                  (lang === 'th' ? 'กำลังประมวลผลกลยุทธ์...' : 'Evaluating candidate routes...')}
              </span>
            </span>
            <span className="font-mono font-semibold text-blue-200 tabular-nums shrink-0">
              {progress.completed} / {progress.total || 12} {t.checksLabel}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#0b0f19] overflow-hidden border border-white/[0.06]">
            <div
              className="h-full bg-blue-500 transition-all duration-200"
              style={{
                width: `${
                  progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 12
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

      {/* Pre-Optimization Callout */}
      {!report && !isOptimizing && (
        <div
          className={`rounded-lg border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isSimCompleted
              ? 'bg-emerald-500/10 border-emerald-400/30'
              : 'bg-[#0b0f19]/65 border-dashed border-white/[0.12]'
          }`}
        >
          <div className="space-y-1 text-xs">
            <div className="font-semibold text-slate-100">
              {isSimCompleted
                ? lang === 'th'
                  ? `จำลองเสร็จสิ้น — พบทางเดินแออัด ${currentMetricsSummary.congestedCount} จุด (รอคิวสูงสุด ${currentMetricsSummary.maxWaitS.toFixed(1)}s)`
                  : `Simulation complete — ${currentMetricsSummary.congestedCount} congested passages detected (max wait ${currentMetricsSummary.maxWaitS.toFixed(1)}s)`
                : hasActiveRunData
                  ? lang === 'th'
                    ? `รอบปัจจุบันมีทางเดินแออัด ${currentMetricsSummary.congestedCount} จุด (ความหนาแน่นสูงสุด ${currentMetricsSummary.peakDensityPpm2.toFixed(2)} คน/ตร.ม.)`
                    : `Active simulation has ${currentMetricsSummary.congestedCount} congested passages (peak ${currentMetricsSummary.peakDensityPpm2.toFixed(2)} p/m²)`
                  : lang === 'th'
                    ? 'พร้อมค้นหาเส้นทางและจังหวะปล่อยตัวที่ลดคอขวดได้มากที่สุด'
                    : 'Ready to search for the lowest-bottleneck evacuation routing & timing'}
            </div>
            <p className="text-slate-400 leading-relaxed max-w-2xl">
              {lang === 'th'
                ? 'ระบบจะทดลองแผนการเกลี่ยบันไดและปล่อยตัวเป็นรอบบน Web Worker เทียบกับค่าพื้นฐาน แล้วสรุปตารางคำแนะนำรายห้องที่นำไปเล่นบนผัง 2 มิติได้ทันที'
                : 'Runs deterministic candidate plans on this building in a background worker, compares stairwell loads, bottleneck duration, and queue waits against Baseline, and builds a step-by-step escape schedule you can apply directly onto the 2D floor plan.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRunOptimizer}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.computeLeastBottleneck}
          </button>
        </div>
      )}

      {/* Full Optimizer Output Report */}
      {report && !isOptimizing && (
        <div className="space-y-4">
          {/* Winner Headline Banner + Direct Apply CTA */}
          <div className="rounded-xl bg-[#0b0f19]/75 border border-emerald-400/30 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
                  {t.bestBalancedBadge}
                </span>
                <h4 className="text-sm font-semibold text-slate-50">{winnerCopy.name}</h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {lang === 'th' ? (
                  <>
                    {winnerCopy.description} ลดเวลารอคิวสูงสุดจาก{' '}
                    <strong className="font-mono text-slate-100">
                      {report.baseline.maxIndividualWaitS.toFixed(1)}s
                    </strong>{' '}
                    เหลือ{' '}
                    <strong className="font-mono text-emerald-300">
                      {report.recommended.maxIndividualWaitS.toFixed(1)}s
                    </strong>
                    {report.improvements.evacuationTimeDeltaPct > 0
                      ? ` และอพยพเสร็จเร็วขึ้น ${report.improvements.evacuationTimeDeltaPct.toFixed(1)}%`
                      : ''}
                  </>
                ) : (
                  <>
                    {winnerCopy.description} Cut longest queue wait from{' '}
                    <strong className="font-mono text-slate-100">
                      {report.baseline.maxIndividualWaitS.toFixed(1)}s
                    </strong>{' '}
                    to{' '}
                    <strong className="font-mono text-emerald-300">
                      {report.recommended.maxIndividualWaitS.toFixed(1)}s
                    </strong>
                    {report.improvements.evacuationTimeDeltaPct > 0
                      ? ` and completed ${report.improvements.evacuationTimeDeltaPct.toFixed(1)}% faster overall.`
                      : '.'}
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onApplyCandidate(report.recommended, true)}
              className={`inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg transition-colors shrink-0 cursor-pointer ${
                isRecommendedApplied
                  ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isRecommendedApplied ? t.replayAppliedBtn : t.applyWatchBtn}
            </button>
          </div>

          {/* 4 Before -> After Comparison Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg bg-[#0b0f19]/70 border border-white/[0.08] p-3">
              <div className="text-xs font-medium text-slate-400">{t.longestQueueWait}</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-emerald-400">
                  {report.recommended.maxIndividualWaitS.toFixed(1)}s
                </span>
                <span className="text-xs text-slate-400 line-through">
                  {report.baseline.maxIndividualWaitS.toFixed(1)}s
                </span>
              </div>
              <div className="mt-1 text-xs font-medium text-emerald-300 font-mono tabular-nums">
                {report.improvements.waitTimeDeltaPct >= 0
                  ? lang === 'th'
                    ? `-${report.improvements.waitTimeDeltaPct.toFixed(1)}% เวลารอคิว`
                    : `-${report.improvements.waitTimeDeltaPct.toFixed(1)}% queue wait`
                  : `+${Math.abs(report.improvements.waitTimeDeltaPct).toFixed(1)}%`}
              </div>
            </div>

            <div className="rounded-lg bg-[#0b0f19]/70 border border-white/[0.08] p-3">
              <div className="text-xs font-medium text-slate-400">{t.totalEvacTime}</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-slate-50">
                  {report.recommended.totalEvacuationTimeS !== null
                    ? `${report.recommended.totalEvacuationTimeS.toFixed(1)}s`
                    : t.incompleteText}
                </span>
                <span className="text-xs text-slate-400 line-through">
                  {report.baseline.totalEvacuationTimeS !== null
                    ? `${report.baseline.totalEvacuationTimeS.toFixed(1)}s`
                    : '-'}
                </span>
              </div>
              <div
                className={`mt-1 text-xs font-medium font-mono tabular-nums ${
                  report.improvements.evacuationTimeDeltaPct > 0.5
                    ? 'text-emerald-300'
                    : report.improvements.evacuationTimeDeltaPct < -0.5
                      ? 'text-amber-300'
                      : 'text-slate-300'
                }`}
              >
                {report.improvements.evacuationTimeDeltaPct > 0.5
                  ? `${report.improvements.evacuationTimeDeltaPct.toFixed(1)}% ${t.fasterWord}`
                  : report.improvements.evacuationTimeDeltaPct < -0.5
                    ? `${Math.abs(report.improvements.evacuationTimeDeltaPct).toFixed(1)}% ${t.slowerWord}`
                    : t.similarWord}
              </div>
            </div>

            <div className="rounded-lg bg-[#0b0f19]/70 border border-white/[0.08] p-3">
              <div className="text-xs font-medium text-slate-400">{t.criticalSegsTitle}</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-slate-50">
                  {report.improvements.criticalEdgesAfter}
                </span>
                <span className="text-xs text-slate-400 line-through">
                  {report.improvements.criticalEdgesBefore}
                </span>
              </div>
              <div className="mt-1 text-xs font-medium text-emerald-300 font-mono tabular-nums">
                {report.improvements.criticalEdgesBefore - report.improvements.criticalEdgesAfter > 0
                  ? lang === 'th'
                    ? `ลดได้ ${report.improvements.criticalEdgesBefore - report.improvements.criticalEdgesAfter} จุดวิกฤต`
                    : `${report.improvements.criticalEdgesBefore - report.improvements.criticalEdgesAfter} critical edges eliminated`
                  : `${t.peakDensityCol} ${report.recommended.peakDensityPpm2.toFixed(2)} ${densityUnitShort}`}
              </div>
            </div>

            <div className="rounded-lg bg-[#0b0f19]/70 border border-white/[0.08] p-3">
              <div className="text-xs font-medium text-slate-400">{t.cumCongTimeTitle}</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-slate-50">
                  {Math.round(report.recommended.cumulativeCongestionS)}s
                </span>
                <span className="text-xs text-slate-400 line-through">
                  {Math.round(report.baseline.cumulativeCongestionS)}s
                </span>
              </div>
              <div className="mt-1 text-xs font-medium text-emerald-300 font-mono tabular-nums">
                {report.baseline.cumulativeCongestionS > 0
                  ? lang === 'th'
                    ? `-${Math.round(
                        ((report.baseline.cumulativeCongestionS -
                          report.recommended.cumulativeCongestionS) /
                          report.baseline.cumulativeCongestionS) *
                          100
                      )}% ความแออัดสะสม`
                    : `-${Math.round(
                        ((report.baseline.cumulativeCongestionS -
                          report.recommended.cumulativeCongestionS) /
                          report.baseline.cumulativeCongestionS) *
                          100
                      )}% congestion duration`
                  : '-'}
              </div>
            </div>
          </div>

          {/* 2-Column Visual Outputs: Before vs. After Curve + Stairwell Load Balance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#0b0f19]/60 border border-white/[0.08] p-4 flex flex-col">
              <div className="mb-3">
                <h4 className="text-xs font-semibold text-slate-100">{t.curveCompareTitle}</h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  {lang === 'th'
                    ? `จำนวนผู้อพยพสะสมตามเวลา (Seed ${report.seed})`
                    : `Cumulative exits over time (seed ${report.seed})`}
                </p>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={comparisonCurve}
                    margin={{ top: 5, right: 16, left: 0, bottom: 5 }}
                  >
                    <defs>
                      <linearGradient id="optFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.06)" />
                    <XAxis
                      dataKey="timeS"
                      type="number"
                      domain={[0, Math.max(1, maxCurveTime)]}
                      ticks={curveXTicks}
                      stroke="#94a3b8"
                      fontSize={12}
                      tickFormatter={(v) => `${Math.round(v)}s`}
                    />
                    <YAxis stroke="#94a3b8" fontSize={12} domain={[0, report.totalOccupants]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1c253b',
                        borderColor: 'rgba(255, 255, 255, 0.14)',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                      labelFormatter={(label) =>
                        `${lang === 'th' ? 'เวลา' : 'Time'}: ${label}s`
                      }
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#e2e8f0' }} />
                    <Area
                      name={lang === 'th' ? 'พื้นฐาน (Baseline)' : 'Baseline'}
                      type="monotone"
                      dataKey="baseline"
                      stroke="#94a3b8"
                      strokeDasharray="4 3"
                      strokeWidth={2}
                      fill="transparent"
                      isAnimationActive={false}
                    />
                    <Area
                      name={lang === 'th' ? 'แผนลดคอขวด (Optimized)' : 'Optimized Plan'}
                      type="monotone"
                      dataKey="optimized"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fill="url(#optFill)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Stairwell / Exit Load Balance */}
            <div className="rounded-xl bg-[#0b0f19]/60 border border-white/[0.08] p-4 flex flex-col justify-between">
              <div className="mb-3">
                <h4 className="text-xs font-semibold text-slate-100">{t.stairBalanceTitle}</h4>
                <p className="text-xs text-slate-400 mt-0.5">{t.stairBalanceSub}</p>
              </div>

              <div className="space-y-3">
                {report.stairwellLoads.map((sw) => {
                  const beforePct =
                    report.totalOccupants > 0
                      ? Math.round((sw.beforeOccupants / report.totalOccupants) * 100)
                      : 0;
                  const afterPct =
                    report.totalOccupants > 0
                      ? Math.round((sw.afterOccupants / report.totalOccupants) * 100)
                      : 0;
                  const diff = sw.afterOccupants - sw.beforeOccupants;

                  return (
                    <div key={sw.stairwellId} className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-200">
                          {formatTargetLabelByLang(sw.label, lang)}
                        </span>
                        <span className="font-mono tabular-nums text-xs text-slate-300">
                          {sw.beforeOccupants} ({beforePct}%) →{' '}
                          <strong className="text-emerald-300">
                            {sw.afterOccupants} ({afterPct}%)
                          </strong>
                          {diff !== 0 && (
                            <span
                              className={`ml-1.5 ${diff < 0 ? 'text-sky-300' : 'text-amber-300'}`}
                            >
                              ({diff > 0 ? `+${diff}` : diff})
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-[#131a2a] overflow-hidden">
                          <div
                            className="h-full bg-slate-500/80"
                            style={{ width: `${Math.min(100, beforePct * 2)}%` }}
                          />
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#131a2a] overflow-hidden">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${Math.min(100, afterPct * 2)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 pt-2 border-t border-white/[0.06] flex items-center gap-4 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-1.5 rounded-full bg-slate-500" />
                  {t.baselineShareLegend}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-1.5 rounded-full bg-emerald-500" />
                  {t.optimizedShareLegend}
                </span>
              </div>
            </div>
          </div>

          {/* Segmented Detail Inspector */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex flex-wrap items-center bg-[#0b0f19] p-1 rounded-lg border border-white/[0.08] gap-1"
                role="tablist"
                aria-label={t.optimizerTitle}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'action-plan'}
                  onClick={() => setActiveTab('action-plan')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'action-plan'
                      ? 'bg-[#1c253b] text-white border border-white/[0.12]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.tabActionPlan} ({report.roomInstructions.length} {t.roomsUnit})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'bottlenecks'}
                  onClick={() => setActiveTab('bottlenecks')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'bottlenecks'
                      ? 'bg-[#1c253b] text-white border border-white/[0.12]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.tabBottleneckDiff} ({report.bottleneckComparisons.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'candidates'}
                  onClick={() => setActiveTab('candidates')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'candidates'
                      ? 'bg-[#1c253b] text-white border border-white/[0.12]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t.tabAllStrategies} ({report.candidates.length})
                </button>
              </div>

              {activeTab === 'action-plan' && reroutedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyRerouted((p) => !p)}
                  aria-pressed={onlyRerouted}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    onlyRerouted
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-[#1c253b] border-white/[0.08] text-slate-300 hover:bg-[#24304c]'
                  }`}
                >
                  {onlyRerouted
                    ? `${t.showingRerouted} (${reroutedCount})`
                    : `${t.filterRerouted} (${reroutedCount})`}
                </button>
              )}
            </div>

            {/* Tab 1: Room-by-Room Action Plan */}
            {activeTab === 'action-plan' && (
              <>
                <div className="hidden sm:block overflow-x-auto border border-white/[0.08] rounded-lg max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#1c253b] text-slate-300 border-b border-white/[0.08] sticky top-0">
                      <tr>
                        <th className="py-2 px-3 font-semibold">{t.waveTimingCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.roomCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.floorCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.occupantsCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.assignedRouteCol}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.08]">
                      {filteredInstructions.map((item) => {
                        const beforeTarget = formatTargetLabelByLang(item.beforeTargetLabel, lang);
                        const afterTarget = formatTargetLabelByLang(item.afterTargetLabel, lang);
                        return (
                          <tr key={item.roomId} className="hover:bg-[#1c253b]/60 transition-colors">
                            <td className="py-2 px-3 font-mono tabular-nums">
                              <span className="font-semibold text-slate-100">
                                {t.waveWord} {item.waveIndex}
                              </span>{' '}
                              <span className="text-slate-400">
                                ({item.recommendedDelayS === 0 ? '0s' : `+${item.recommendedDelayS}s`})
                              </span>
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-100">
                              {formatRoomLabelByLang(item.roomLabel, lang)}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-300">
                              {t.floorPrefix} {item.floor}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-300 tabular-nums">
                              {item.occupants}
                            </td>
                            <td className="py-2 px-3">
                              {item.changedRoute ? (
                                <span className="inline-flex flex-wrap items-center gap-1.5">
                                  <span className="text-slate-400">{beforeTarget}</span>
                                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                                  <span className="font-semibold text-emerald-300">
                                    {afterTarget}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-xs font-semibold text-emerald-300">
                                    {t.reroutedBadge}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-slate-300">{afterTarget}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards (<640px) */}
                <div className="sm:hidden space-y-2 max-h-96 overflow-y-auto pr-1">
                  {filteredInstructions.map((item) => {
                    const beforeTarget = formatTargetLabelByLang(item.beforeTargetLabel, lang);
                    const afterTarget = formatTargetLabelByLang(item.afterTargetLabel, lang);
                    return (
                      <div
                        key={item.roomId}
                        className="rounded-lg bg-[#0b0f19]/65 border border-white/[0.08] p-3 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-100">
                            {formatRoomLabelByLang(item.roomLabel, lang)}
                          </span>
                          <span className="font-mono text-emerald-300 font-semibold">
                            {t.waveWord} {item.waveIndex} ·{' '}
                            {item.recommendedDelayS === 0 ? '0s' : `+${item.recommendedDelayS}s`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                          <span>
                            {t.floorWord} {item.floor}
                          </span>
                          <span>
                            {item.occupants} {t.peopleUnit}
                          </span>
                        </div>
                        <div className="pt-1 border-t border-white/[0.06] text-xs">
                          {item.changedRoute ? (
                            <span className="inline-flex flex-wrap items-center gap-1.5 text-emerald-300 font-medium">
                              <span className="text-slate-400">{beforeTarget}</span>
                              <ArrowRight className="w-3 h-3" />
                              <span>{afterTarget}</span>
                            </span>
                          ) : (
                            <span className="text-slate-300">{afterTarget}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Tab 2: Bottleneck Relief Comparison */}
            {activeTab === 'bottlenecks' && (
              <>
                <div className="hidden sm:block overflow-x-auto border border-white/[0.08] rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#1c253b] text-slate-300 border-b border-white/[0.08]">
                      <tr>
                        <th className="py-2 px-3 font-semibold">{t.passageCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.densityBeforeAfterCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.maxQueueCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.durationAbove2Col}</th>
                        <th className="py-2 px-3 font-semibold">{t.statusCol}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.08]">
                      {report.bottleneckComparisons.map((b) => {
                        const isHighlighted = highlightedEdgeId === b.edgeId;
                        return (
                          <tr
                            key={b.edgeId}
                            tabIndex={0}
                            onMouseEnter={() => onHighlightEdge?.(b.edgeId)}
                            onMouseLeave={() => onHighlightEdge?.(null)}
                            onClick={() => onSelectBottleneck?.(b.edgeId)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectBottleneck?.(b.edgeId);
                              }
                            }}
                            className={`cursor-pointer transition-colors ${
                              isHighlighted
                                ? 'bg-amber-500/10 ring-1 ring-inset ring-amber-400/40'
                                : 'hover:bg-[#1c253b]/70'
                            }`}
                          >
                            <td className="py-2 px-3 font-medium text-slate-100">
                              <span className="inline-flex items-center gap-1.5">
                                <span>{formatEdgeLabelByLang(b.edgeLabel, lang)}</span>
                                {isHighlighted && (
                                  <Crosshair className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                )}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums">
                              <span className="text-slate-400">
                                {b.beforePeakDensityPpm2.toFixed(2)}
                              </span>{' '}
                              →{' '}
                              <span className="font-semibold text-emerald-300">
                                {b.afterPeakDensityPpm2.toFixed(2)} {densityUnitShort}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums">
                              <span className="text-slate-400">{b.beforeMaxQueue}</span> →{' '}
                              <span className="font-semibold text-slate-100">{b.afterMaxQueue}</span>
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums">
                              <span className="text-slate-400">{b.beforeTimeAbove2S.toFixed(1)}s</span>{' '}
                              →{' '}
                              <span className="font-semibold text-emerald-300">
                                {b.afterTimeAbove2S.toFixed(1)}s
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold border ${getDiffBadgeClass(b.status)}`}
                              >
                                {formatDiffStatusLabel(b.status, lang)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards (<640px) */}
                <div className="sm:hidden space-y-2">
                  {report.bottleneckComparisons.map((b) => (
                    <button
                      key={b.edgeId}
                      type="button"
                      onClick={() => onSelectBottleneck?.(b.edgeId)}
                      className="w-full text-left rounded-lg bg-[#0b0f19]/65 border border-white/[0.08] p-3 space-y-2 text-xs cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-slate-100 leading-snug">
                          {formatEdgeLabelByLang(b.edgeLabel, lang)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${getDiffBadgeClass(b.status)}`}
                        >
                          {formatDiffStatusLabel(b.status, lang)}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-white/[0.06] font-mono tabular-nums text-xs">
                        <div>
                          <div className="text-slate-400">{densityUnitShort}</div>
                          <div className="text-emerald-300 font-semibold">
                            {b.beforePeakDensityPpm2.toFixed(2)}→{b.afterPeakDensityPpm2.toFixed(2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">{t.maxQueueCol}</div>
                          <div className="text-slate-100 font-semibold">
                            {b.beforeMaxQueue}→{b.afterMaxQueue}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">&ge; 2.0</div>
                          <div className="text-emerald-300 font-semibold">
                            {b.beforeTimeAbove2S.toFixed(0)}s→{b.afterTimeAbove2S.toFixed(0)}s
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Tab 3: All Tested Candidate Strategies */}
            {activeTab === 'candidates' && (
              <>
                <div className="hidden sm:block overflow-x-auto border border-white/[0.08] rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#1c253b] text-slate-300 border-b border-white/[0.08]">
                      <tr>
                        <th className="py-2 px-3 font-semibold">{t.candidateCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.totalTimeCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.longestQueueWait}</th>
                        <th className="py-2 px-3 font-semibold">{t.criticalEdgesCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.congTimeCol}</th>
                        <th className="py-2 px-3 font-semibold">{t.actionCol}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.08]">
                      {report.candidates.map((cand, idx) => {
                        const isApplied = appliedCandidateId === cand.id;
                        const copy = formatOptimizerCandidateCopy(cand, lang);
                        return (
                          <tr
                            key={cand.id}
                            className={`hover:bg-[#1c253b]/60 transition-colors ${
                              idx === 0 ? 'bg-emerald-500/[0.06]' : ''
                            }`}
                          >
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                                <span>{copy.name}</span>
                                {idx === 0 && (
                                  <span className="px-1.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
                                    {t.optimalBadge}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-200 tabular-nums">
                              {cand.totalEvacuationTimeS !== null
                                ? `${cand.totalEvacuationTimeS.toFixed(1)}s`
                                : t.incompleteText}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-200 tabular-nums">
                              {cand.maxIndividualWaitS.toFixed(1)}s
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-200 tabular-nums">
                              {cand.criticalEdgeCount}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-300 tabular-nums">
                              {Math.round(cand.cumulativeCongestionS)}s
                            </td>
                            <td className="py-2 px-3">
                              <button
                                type="button"
                                onClick={() => onApplyCandidate(cand, true)}
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                  isApplied
                                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                    : 'bg-[#1c253b] border-white/[0.1] text-slate-200 hover:bg-[#24304c]'
                                }`}
                              >
                                {isApplied ? t.activeBtn : t.applyPlanBtn}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards (<640px) */}
                <div className="sm:hidden space-y-2">
                  {report.candidates.map((cand, idx) => {
                    const isApplied = appliedCandidateId === cand.id;
                    const copy = formatOptimizerCandidateCopy(cand, lang);
                    return (
                      <div
                        key={cand.id}
                        className="rounded-lg bg-[#0b0f19]/65 border border-white/[0.08] p-3 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-100">{copy.name}</span>
                          {idx === 0 && (
                            <span className="px-1.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 shrink-0">
                              {t.optimalBadge}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-white/[0.06] font-mono tabular-nums text-xs">
                          <div>
                            <div className="text-slate-400">{t.totalTimeCol}</div>
                            <div className="text-slate-100 font-semibold">
                              {cand.totalEvacuationTimeS?.toFixed(1) ?? '-'}s
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">{t.maxQueueCol}</div>
                            <div className="text-emerald-300 font-semibold">
                              {cand.maxIndividualWaitS.toFixed(1)}s
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-400">{t.criticalEdgesCol}</div>
                            <div className="text-slate-100 font-semibold">
                              {cand.criticalEdgeCount}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onApplyCandidate(cand, true)}
                          className={`w-full py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                            isApplied
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                              : 'bg-[#1c253b] border-white/[0.1] text-slate-200 hover:bg-[#24304c]'
                          }`}
                        >
                          {isApplied ? t.activeOnMapBtn : t.applyWatchBtn}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
