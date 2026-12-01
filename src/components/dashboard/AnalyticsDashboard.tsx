import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import {
  SimulationMetrics,
  BatchResult,
  OptimizationReport,
  OptimizationCandidate,
} from '../../types/results';
import { EdgeBottleneckMetric } from '../../engine/metrics/MetricsCollector';
import { BottleneckAnalyzer, BottleneckSeverity } from '../../analytics/BottleneckAnalyzer';
import { Statistics } from '../../analytics/Statistics';
import { formatScenarioLabel, computeReadableTimeTicks } from '../../utils/chartUtils';
import { CsvExporter } from '../../utils/exportCsv';
import { SerializationUtil } from '../../utils/serialization';
import { OptimizationPanel } from './OptimizationPanel';
import { Download, Play, BarChart3, Crosshair, Sparkles } from 'lucide-react';

interface AnalyticsDashboardProps {
  metrics: SimulationMetrics;
  timeSeries: { timeS: number; evacuatedCount: number }[];
  bottlenecks: EdgeBottleneckMetric[];
  batchResults: BatchResult[];
  scenario: string;
  isCompleted: boolean;
  isPlaying: boolean;
  onOpenBatchModal: () => void;
  highlightedEdgeId?: string | null;
  onHighlightEdge?: (edgeId: string | null) => void;
  onSelectBottleneck?: (edgeId: string) => void;
  optimizationReport: OptimizationReport | null;
  isOptimizing: boolean;
  optimizerProgress: { completed: number; total: number; label: string };
  optimizerError: string | null;
  appliedCandidateId: string | null;
  onRunOptimizer: () => void;
  onApplyCandidate: (candidate: OptimizationCandidate, autoPlay: boolean) => void;
  onClearAppliedPlan: () => void;
}

function getDensityLevel(density: number): {
  label: string;
  badgeClass: string;
} {
  if (density >= 3.0) {
    return {
      label: 'Critical',
      badgeClass: 'bg-red-500/15 text-red-300 border-red-400/35',
    };
  }
  if (density >= 2.0) {
    return {
      label: 'High',
      badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
    };
  }
  if (density >= 1.0) {
    return {
      label: 'Moderate',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
    };
  }
  return {
    label: 'Low',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  };
}

function getSeverityBadge(severity: BottleneckSeverity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-red-500/15 text-red-300 border-red-400/35';
    case 'HIGH':
      return 'bg-orange-500/15 text-orange-300 border-orange-400/35';
    case 'MODERATE':
      return 'bg-amber-500/15 text-amber-300 border-amber-400/35';
    default:
      return 'bg-slate-700/40 text-slate-300 border-white/[0.12]';
  }
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  metrics,
  timeSeries,
  bottlenecks,
  batchResults,
  scenario,
  isCompleted,
  isPlaying,
  onOpenBatchModal,
  highlightedEdgeId = null,
  onHighlightEdge,
  onSelectBottleneck,
  optimizationReport,
  isOptimizing,
  optimizerProgress,
  optimizerError,
  appliedCandidateId,
  onRunOptimizer,
  onApplyCandidate,
  onClearAppliedPlan,
}) => {
  const rankedAll = useMemo(() => BottleneckAnalyzer.rankBottlenecks(bottlenecks), [bottlenecks]);
  const activeBottleneckRows = useMemo(
    () => rankedAll.filter((b) => b.peakDensityPpm2 > 0 || b.maxQueueLength > 0).slice(0, 8),
    [rankedAll]
  );
  const congestedPassageCount = useMemo(
    () => rankedAll.filter((b) => b.peakDensityPpm2 >= 2.0).length,
    [rankedAll]
  );

  const densityInfo = getDensityLevel(metrics.peakDensityPpm2);
  const baselineBatch = batchResults.find((b) => b.scenario === 'BASELINE');
  const scenarioDisplay = formatScenarioLabel(scenario);

  const maxSeriesTime = timeSeries.length > 0 ? timeSeries[timeSeries.length - 1].timeS : 0;
  const evacXTicks = useMemo(() => computeReadableTimeTicks(maxSeriesTime), [maxSeriesTime]);

  const handleExportBottlenecksCsv = () => {
    const csvContent = CsvExporter.exportBottlenecksCsv(bottlenecks);
    SerializationUtil.downloadFile(csvContent, 'evacflow_bottlenecks.csv', 'text/csv');
  };

  const handleExportTimeSeriesCsv = () => {
    const csvContent = CsvExporter.exportTimeSeriesCsv(timeSeries);
    SerializationUtil.downloadFile(csvContent, 'evacflow_evacuation_curve.csv', 'text/csv');
  };

  // Plain-English takeaway sentence for quick scanning
  const summaryMessage = (() => {
    if (metrics.timeS === 0 && !isPlaying) {
      return 'Simulation ready. Press Start Simulation above to observe occupant movement, or run a Batch Comparison to test all three strategies side by side.';
    }
    if (isCompleted) {
      const topSpot = activeBottleneckRows[0];
      const spotText = topSpot
        ? ` Heaviest congestion occurred at "${topSpot.edgeLabel}" (${topSpot.peakDensityPpm2.toFixed(2)} persons/m²).`
        : '';
      return `All ${metrics.evacuatedCount} occupants evacuated in ${metrics.timeS.toFixed(1)} seconds under ${scenarioDisplay}. Peak density reached ${metrics.peakDensityPpm2.toFixed(2)} persons/m² (${densityInfo.label}), with a maximum queue wait of ${metrics.maxIndividualWaitS.toFixed(1)} seconds.${spotText}`;
    }
    return `Simulation running (${scenarioDisplay}) at ${metrics.timeS.toFixed(1)}s — ${metrics.evacuatedCount} of ${metrics.totalOccupants} occupants have evacuated, ${metrics.movingCount} are moving, and ${metrics.queuedCount} are waiting in queues.`;
  })();

  const renderDeltaBadge = (r: BatchResult) => {
    if (r.scenario === 'BASELINE') {
      return <span className="text-slate-400">Reference</span>;
    }
    const reduction =
      baselineBatch?.meanEvacuationTimeS && r.meanEvacuationTimeS
        ? Statistics.calculateReductionPercent(
            baselineBatch.meanEvacuationTimeS,
            r.meanEvacuationTimeS
          )
        : null;
    if (reduction === null) return <span className="text-slate-400">N/A</span>;
    if (reduction > 0.5) {
      return <span className="text-emerald-400">{reduction.toFixed(1)}% faster</span>;
    }
    if (reduction < -0.5) {
      return <span className="text-red-400">{Math.abs(reduction).toFixed(1)}% slower</span>;
    }
    return <span className="text-slate-300">Similar (~0%)</span>;
  };

  return (
    <section className="space-y-3.5" aria-label="Simulation analytics and results">
      {/* Plain-English Outcome Summary + Post-Simulation Optimization Quick Trigger */}
      <div className="bg-[#131a2a] border border-white/[0.08] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <p className="text-sm text-slate-200 leading-snug flex-1 min-w-[240px]">
          {summaryMessage}
        </p>
        {isCompleted && !appliedCandidateId && (
          <button
            type="button"
            onClick={onRunOptimizer}
            disabled={isOptimizing}
            className="inline-flex items-center gap-1.5 h-7 px-3 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isOptimizing
              ? 'Optimizing...'
              : optimizationReport
                ? 'View / Re-run Optimal Plan'
                : 'Find Least-Bottleneck Plan'}
          </button>
        )}
      </div>

      {/* Key Metrics Row (anchored inside desktop initial viewport) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#131a2a] border border-white/[0.08] rounded-xl p-3.5">
          <div className="text-xs font-medium text-slate-400">
            {isCompleted ? 'Total Evacuation Time' : 'Elapsed Simulation Time'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl font-bold text-slate-50">
              {metrics.timeS.toFixed(1)}
            </span>
            <span className="text-xs font-sans font-medium text-slate-400">seconds</span>
          </div>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {metrics.evacuatedCount} / {metrics.totalOccupants} occupants exited
          </p>
        </div>

        <div className="bg-[#131a2a] border border-white/[0.08] rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Peak Crowd Density</span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${densityInfo.badgeClass}`}
            >
              {densityInfo.label}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl font-bold text-slate-50">
              {metrics.peakDensityPpm2.toFixed(2)}
            </span>
            <span className="text-xs font-sans font-medium text-slate-400">persons/m²</span>
          </div>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            Current max: {metrics.currentDensityPpm2.toFixed(2)} persons/m²
          </p>
        </div>

        <div className="bg-[#131a2a] border border-white/[0.08] rounded-xl p-3.5">
          <div className="text-xs font-medium text-slate-400">Longest Queue Wait</div>
          <div className="mt-1.5 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl font-bold text-slate-50">
              {metrics.maxIndividualWaitS.toFixed(1)}
            </span>
            <span className="text-xs font-sans font-medium text-slate-400">seconds</span>
          </div>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            Average wait event: {metrics.meanQueueWaitS.toFixed(1)}s · Queued now: {metrics.queuedCount}
          </p>
        </div>

        <div className="bg-[#131a2a] border border-white/[0.08] rounded-xl p-3.5">
          <div className="text-xs font-medium text-slate-400">Congested Passages</div>
          <div className="mt-1.5 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-2xl font-bold text-slate-50">{congestedPassageCount}</span>
            <span className="text-xs font-sans font-medium text-slate-400">locations</span>
          </div>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            Active now (&ge; 2.0 p/m²): {metrics.activeBottlenecks}
          </p>
        </div>
      </div>

      {/* Charts Row: Evacuation Curve + Strategy Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Evacuation Progress Curve */}
        <div className="bg-[#131a2a] border border-white/[0.08] rounded-xl p-4 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Evacuation Progress Over Time
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Cumulative number of occupants reaching an exit
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportTimeSeriesCsv}
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Curve CSV
            </button>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={
                  timeSeries.length > 0 ? timeSeries : [{ timeS: 0, evacuatedCount: 0 }]
                }
                margin={{ top: 5, right: 16, left: 0, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="evacFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.06)" />
                <XAxis
                  dataKey="timeS"
                  type="number"
                  domain={[0, Math.max(1, Math.ceil(maxSeriesTime))]}
                  ticks={evacXTicks}
                  stroke="#94a3b8"
                  fontSize={11}
                  tickFormatter={(v) => `${Math.round(v)}s`}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  domain={[0, metrics.totalOccupants || 100]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1c253b',
                    borderColor: 'rgba(255, 255, 255, 0.14)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                  itemStyle={{ color: '#93c5fd' }}
                  labelStyle={{ color: '#cbd5e1', fontWeight: 600 }}
                  formatter={(val) => [`${val} occupants`, 'Evacuated']}
                  labelFormatter={(label) => `Time: ${label}s`}
                />
                <Area
                  type="monotone"
                  dataKey="evacuatedCount"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  fill="url(#evacFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Strategy Comparison Panel */}
        <div className="bg-[#131a2a] border border-white/[0.08] rounded-xl p-4 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Strategy Comparison (Batch Results)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Average completion time using identical paired random seeds
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenBatchModal}
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <Play className="w-3 h-3" />
              {batchResults.length > 0 ? 'Re-run Batch' : 'Run Batch'}
            </button>
          </div>

          {batchResults.length > 0 ? (
            <div className="space-y-4 flex-1 flex flex-col justify-between">
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={batchResults}
                    margin={{ top: 5, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.06)" />
                    <XAxis
                      dataKey="scenario"
                      stroke="#94a3b8"
                      fontSize={11}
                      tickFormatter={(v) => formatScenarioLabel(String(v))}
                    />
                    <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `${v}s`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1c253b',
                        borderColor: 'rgba(255, 255, 255, 0.14)',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                      itemStyle={{ color: '#e2e8f0' }}
                      labelStyle={{ color: '#cbd5e1', fontWeight: 600 }}
                      labelFormatter={(label) => formatScenarioLabel(String(label))}
                      formatter={(val) => [`${val} seconds`, 'Mean Evacuation Time']}
                    />
                    <Bar dataKey="meanEvacuationTimeS" radius={[6, 6, 0, 0]} maxBarSize={56}>
                      {batchResults.map((entry) => (
                        <Cell
                          key={entry.scenario}
                          fill={
                            entry.scenario === 'BASELINE'
                              ? '#64748b'
                              : entry.scenario === 'ZONING'
                                ? '#3b82f6'
                                : '#10b981'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Desktop Comparison Table */}
              <div className="hidden sm:block overflow-x-auto border border-white/[0.08] rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#1c253b] text-slate-300 border-b border-white/[0.08]">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Strategy</th>
                      <th className="py-2 px-3 font-semibold">Avg Time (± SD)</th>
                      <th className="py-2 px-3 font-semibold">vs. Baseline</th>
                      <th className="py-2 px-3 font-semibold">Peak Density</th>
                      <th className="py-2 px-3 font-semibold">Completed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08] tabular-nums">
                    {batchResults.map((r) => (
                      <tr key={r.scenario} className="hover:bg-[#1c253b]/60 transition-colors">
                        <td className="py-2 px-3 font-semibold text-slate-100">
                          {formatScenarioLabel(r.scenario)}
                        </td>
                        <td className="py-2 px-3 text-slate-200 font-mono">
                          {r.meanEvacuationTimeS !== null
                            ? `${r.meanEvacuationTimeS}s ± ${r.sdEvacuationTimeS ?? 0}s`
                            : 'Incomplete'}
                        </td>
                        <td className="py-2 px-3 font-medium">{renderDeltaBadge(r)}</td>
                        <td className="py-2 px-3 text-slate-200 font-mono">
                          {r.meanPeakDensityPpm2.toFixed(2)} p/m²
                        </td>
                        <td className="py-2 px-3 text-slate-300 font-mono">
                          {r.completedRuns}/{r.iterations}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Comparison Cards (<640px) */}
              <div className="sm:hidden space-y-2.5">
                {batchResults.map((r) => (
                  <div
                    key={r.scenario}
                    className="rounded-lg bg-[#0b0f19]/65 border border-white/[0.08] p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">
                        {formatScenarioLabel(r.scenario)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-300">
                        Completed: {r.completedRuns}/{r.iterations}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/[0.06] tabular-nums">
                      <div>
                        <div className="text-[11px] text-slate-400">Avg Time</div>
                        <div className="font-mono font-semibold text-slate-100 mt-0.5">
                          {r.meanEvacuationTimeS !== null ? `${r.meanEvacuationTimeS}s` : 'Incomplete'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">vs. Baseline</div>
                        <div className="font-medium mt-0.5">{renderDeltaBadge(r)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Peak Density</div>
                        <div className="font-mono text-slate-200 mt-0.5">
                          {r.meanPeakDensityPpm2.toFixed(2)} p/m²
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 rounded-lg bg-[#0b0f19]/65 border border-dashed border-white/[0.12]">
              <p className="text-xs font-medium text-slate-300 max-w-sm leading-relaxed">
                Run a multi-seed batch experiment to compare Baseline, Zoning, and Staggered
                evacuation times, peak densities, and queue waits.
              </p>
              <button
                type="button"
                onClick={onOpenBatchModal}
                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Run 10-Iteration Comparison
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Least-Bottleneck Route & Wave Optimizer */}
      <OptimizationPanel
        report={optimizationReport}
        isOptimizing={isOptimizing}
        progress={optimizerProgress}
        errorMsg={optimizerError}
        isSimCompleted={isCompleted}
        hasActiveRunData={metrics.timeS > 0}
        currentMetricsSummary={{
          peakDensityPpm2: metrics.peakDensityPpm2,
          maxWaitS: metrics.maxIndividualWaitS,
          congestedCount: congestedPassageCount,
        }}
        appliedCandidateId={appliedCandidateId}
        onRunOptimizer={onRunOptimizer}
        onApplyCandidate={onApplyCandidate}
        onClearAppliedPlan={onClearAppliedPlan}
        highlightedEdgeId={highlightedEdgeId}
        onHighlightEdge={onHighlightEdge}
        onSelectBottleneck={onSelectBottleneck}
      />

      {/* Bottleneck Analysis Table (Desktop) + Cards (Mobile) */}
      <div className="bg-[#131a2a] border border-white/[0.08] rounded-xl p-4">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Where Congestion Occurred (Bottleneck Ranking)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Passages ranked by peak density, queue depth, and duration above 2.0 persons/m² · Select any item to inspect on the floor plan
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportBottlenecksCsv}
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-[#1c253b] text-slate-200 hover:bg-[#24304c] hover:text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Bottlenecks CSV
          </button>
        </div>

        {activeBottleneckRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 bg-[#0b0f19]/65 rounded-lg border border-dashed border-white/[0.12]">
            No passage traffic recorded yet. Start the simulation to track crowd density and queue bottlenecks.
          </div>
        ) : (
          <>
            {/* Desktop Table (>=640px) */}
            <div className="hidden sm:block overflow-x-auto border border-white/[0.08] rounded-lg">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.08] text-slate-300 bg-[#1c253b]">
                    <th className="py-2.5 px-3 font-semibold">Rank</th>
                    <th className="py-2.5 px-3 font-semibold">Location</th>
                    <th className="py-2.5 px-3 font-semibold">Type</th>
                    <th className="py-2.5 px-3 font-semibold">Severity</th>
                    <th className="py-2.5 px-3 font-semibold">Peak Density</th>
                    <th className="py-2.5 px-3 font-semibold">Time &ge; 2.0 p/m²</th>
                    <th className="py-2.5 px-3 font-semibold">Max Queue</th>
                    <th className="py-2.5 px-3 font-semibold">Finding &amp; Next Check</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.08]">
                  {activeBottleneckRows.map((b) => {
                    const isHighlighted = highlightedEdgeId === b.edgeId;
                    return (
                      <tr
                        key={b.edgeId}
                        tabIndex={0}
                        onMouseEnter={() => onHighlightEdge?.(b.edgeId)}
                        onMouseLeave={() => onHighlightEdge?.(null)}
                        onFocus={() => onHighlightEdge?.(b.edgeId)}
                        onBlur={() => onHighlightEdge?.(null)}
                        onClick={() => onSelectBottleneck?.(b.edgeId)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectBottleneck?.(b.edgeId);
                          }
                        }}
                        className={`cursor-pointer transition-colors outline-none ${
                          isHighlighted
                            ? 'bg-amber-500/10 ring-1 ring-inset ring-amber-400/40'
                            : 'hover:bg-[#1c253b]/70'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-semibold font-mono text-slate-100 tabular-nums">
                          #{b.rank}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-100">
                          <span className="inline-flex items-center gap-1.5">
                            <span>{b.edgeLabel}</span>
                            {isHighlighted && (
                              <Crosshair className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            )}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                              b.isStair
                                ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                                : 'bg-slate-700/40 text-slate-300 border-white/[0.12]'
                            }`}
                          >
                            {b.isStair ? 'Stairwell' : 'Corridor'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getSeverityBadge(b.severity)}`}
                          >
                            {b.severity}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-semibold font-mono text-slate-100 tabular-nums">
                          {b.peakDensityPpm2.toFixed(2)} p/m²
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-300 tabular-nums">
                          {b.timeAbove2Ppm2S.toFixed(1)}s
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-300 tabular-nums">
                          {b.maxQueueLength} {b.maxQueueLength === 1 ? 'person' : 'people'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-400 max-w-xs">
                          <div className="font-medium text-slate-200">
                            {b.primaryConstrainingFactor}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {b.promptForReview}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Summary Cards (<640px) */}
            <div className="sm:hidden space-y-2.5">
              {activeBottleneckRows.map((b) => {
                const isHighlighted = highlightedEdgeId === b.edgeId;
                return (
                  <button
                    key={b.edgeId}
                    type="button"
                    onClick={() => onSelectBottleneck?.(b.edgeId)}
                    className={`w-full text-left rounded-lg border p-3 space-y-2 text-xs transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-amber-500/10 border-amber-400/50'
                        : 'bg-[#0b0f19]/65 border-white/[0.08] hover:bg-[#1c253b]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-100">#{b.rank}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium border ${
                            b.isStair
                              ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                              : 'bg-slate-700/40 text-slate-300 border-white/[0.12]'
                          }`}
                        >
                          {b.isStair ? 'Stairwell' : 'Corridor'}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getSeverityBadge(b.severity)}`}
                      >
                        {b.severity}
                      </span>
                    </div>

                    <div className="font-medium text-slate-100 flex items-center gap-1.5 leading-snug">
                      <span>{b.edgeLabel}</span>
                      {isHighlighted && (
                        <Crosshair className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-white/[0.06] tabular-nums">
                      <div>
                        <div className="text-[11px] text-slate-400">Peak Density</div>
                        <div className="font-mono font-semibold text-slate-100 mt-0.5">
                          {b.peakDensityPpm2.toFixed(2)} p/m²
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">&ge; 2.0 p/m²</div>
                        <div className="font-mono text-slate-200 mt-0.5">
                          {b.timeAbove2Ppm2S.toFixed(1)}s
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Max Queue</div>
                        <div className="font-mono text-slate-200 mt-0.5">
                          {b.maxQueueLength} {b.maxQueueLength === 1 ? 'person' : 'people'}
                        </div>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-white/[0.06]">
                      <div className="font-medium text-slate-200">
                        {b.primaryConstrainingFactor}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                        {b.promptForReview}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
