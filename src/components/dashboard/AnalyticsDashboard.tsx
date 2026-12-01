import React from 'react';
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
import { SimulationMetrics, BatchResult } from '../../types/results';
import { EdgeBottleneckMetric } from '../../engine/metrics/MetricsCollector';
import { BottleneckAnalyzer, BottleneckSeverity } from '../../analytics/BottleneckAnalyzer';
import { Statistics } from '../../analytics/Statistics';
import { CsvExporter } from '../../utils/exportCsv';
import { SerializationUtil } from '../../utils/serialization';
import { Download, Play, BarChart3 } from 'lucide-react';

interface AnalyticsDashboardProps {
  metrics: SimulationMetrics;
  timeSeries: { timeS: number; evacuatedCount: number }[];
  bottlenecks: EdgeBottleneckMetric[];
  batchResults: BatchResult[];
  scenario: string;
  isCompleted: boolean;
  isPlaying: boolean;
  onOpenBatchModal: () => void;
}

function getDensityLevel(density: number): {
  label: string;
  badgeClass: string;
} {
  if (density >= 3.0) {
    return {
      label: 'Critical',
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  if (density >= 2.0) {
    return {
      label: 'High',
      badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    };
  }
  if (density >= 1.0) {
    return {
      label: 'Moderate',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: 'Low',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
}

function getSeverityBadge(severity: BottleneckSeverity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'HIGH':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'MODERATE':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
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
}) => {
  const rankedAll = BottleneckAnalyzer.rankBottlenecks(bottlenecks);
  const activeBottleneckRows = rankedAll
    .filter((b) => b.peakDensityPpm2 > 0 || b.maxQueueLength > 0)
    .slice(0, 8);

  const densityInfo = getDensityLevel(metrics.peakDensityPpm2);
  const baselineBatch = batchResults.find((b) => b.scenario === 'BASELINE');

  const handleExportBottlenecksCsv = () => {
    const csvContent = CsvExporter.exportBottlenecksCsv(bottlenecks);
    SerializationUtil.downloadFile(csvContent, 'evacflow_bottlenecks.csv', 'text/csv');
  };

  const handleExportTimeSeriesCsv = () => {
    const csvContent = CsvExporter.exportTimeSeriesCsv(timeSeries);
    SerializationUtil.downloadFile(csvContent, 'evacflow_evacuation_curve.csv', 'text/csv');
  };

  // Plain-English takeaway sentence for effortless comprehension
  const summaryMessage = (() => {
    if (metrics.timeS === 0 && !isPlaying) {
      return 'Simulation ready. Press Start Simulation above to observe occupant movement, or run a Batch Comparison to test all three strategies side by side.';
    }
    if (isCompleted) {
      const topSpot = activeBottleneckRows[0];
      const spotText = topSpot
        ? ` Heaviest congestion occurred at "${topSpot.edgeLabel}" (${topSpot.peakDensityPpm2.toFixed(2)} persons/m²).`
        : '';
      return `All ${metrics.evacuatedCount} occupants evacuated in ${metrics.timeS.toFixed(1)} seconds under ${scenario}. Peak density reached ${metrics.peakDensityPpm2.toFixed(2)} persons/m² (${densityInfo.label}), with a maximum queue wait of ${metrics.maxIndividualWaitS.toFixed(1)} seconds.${spotText}`;
    }
    return `Simulation running (${scenario}) at ${metrics.timeS.toFixed(1)}s — ${metrics.evacuatedCount} of ${metrics.totalOccupants} occupants have evacuated, ${metrics.movingCount} are moving, and ${metrics.queuedCount} are waiting in queues.`;
  })();

  return (
    <section className="space-y-5" aria-label="Simulation analytics and results">
      {/* Plain-English Outcome Summary */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
        <p className="text-sm text-slate-700 leading-relaxed">{summaryMessage}</p>
      </div>

      {/* Key Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {isCompleted ? 'Total Evacuation Time' : 'Elapsed Simulation Time'}
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold text-slate-900">
              {metrics.timeS.toFixed(1)}
            </span>
            <span className="text-xs font-medium text-slate-500">seconds</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.evacuatedCount} / {metrics.totalOccupants} occupants exited
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Peak Crowd Density</span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${densityInfo.badgeClass}`}
            >
              {densityInfo.label}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold text-slate-900">
              {metrics.peakDensityPpm2.toFixed(2)}
            </span>
            <span className="text-xs font-medium text-slate-500">persons/m²</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Current max: {metrics.currentDensityPpm2.toFixed(2)} persons/m²
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Longest Queue Wait</div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold text-slate-900">
              {metrics.maxIndividualWaitS.toFixed(1)}
            </span>
            <span className="text-xs font-medium text-slate-500">seconds</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Average wait event: {metrics.meanQueueWaitS.toFixed(1)}s · Queued now: {metrics.queuedCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Congested Passages</div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold text-slate-900">
              {activeBottleneckRows.filter((b) => b.peakDensityPpm2 >= 2.0).length}
            </span>
            <span className="text-xs font-medium text-slate-500">locations</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Active now (&ge; 2.0 p/m²): {metrics.activeBottlenecks}
          </p>
        </div>
      </div>

      {/* Charts Row: Evacuation Curve + Strategy Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Evacuation Progress Curve */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Evacuation Progress Over Time
              </h3>
              <p className="text-xs text-slate-500">
                Cumulative number of occupants reaching an exit
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportTimeSeriesCsv}
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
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
                margin={{ top: 5, right: 12, left: 0, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="evacFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="timeS"
                  type="number"
                  domain={[0, 'dataMax']}
                  stroke="#64748b"
                  fontSize={11}
                  tickFormatter={(v) => `${Math.round(v)}s`}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  domain={[0, metrics.totalOccupants || 100]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#cbd5e1',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#0f172a',
                  }}
                  formatter={(val) => [`${val} occupants`, 'Evacuated']}
                  labelFormatter={(label) => `Time: ${label}s`}
                />
                <Area
                  type="monotone"
                  dataKey="evacuatedCount"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#evacFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Strategy Comparison Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Strategy Comparison (Batch Results)
              </h3>
              <p className="text-xs text-slate-500">
                Average completion time using identical paired random seeds
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenBatchModal}
              className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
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
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="scenario" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `${v}s`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#cbd5e1',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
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
                                ? '#2563eb'
                                : '#059669'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Easy-to-read comparison summary rows */}
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Strategy</th>
                      <th className="py-2 px-3 font-semibold">Avg Time (± SD)</th>
                      <th className="py-2 px-3 font-semibold">vs. Baseline</th>
                      <th className="py-2 px-3 font-semibold">Peak Density</th>
                      <th className="py-2 px-3 font-semibold">Completed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {batchResults.map((r) => {
                      const reduction =
                        baselineBatch?.meanEvacuationTimeS && r.meanEvacuationTimeS
                          ? Statistics.calculateReductionPercent(
                              baselineBatch.meanEvacuationTimeS,
                              r.meanEvacuationTimeS
                            )
                          : null;

                      return (
                        <tr key={r.scenario} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-semibold text-slate-900">
                            {r.scenario}
                          </td>
                          <td className="py-2 px-3 text-slate-800">
                            {r.meanEvacuationTimeS !== null
                              ? `${r.meanEvacuationTimeS}s ± ${r.sdEvacuationTimeS ?? 0}s`
                              : 'Incomplete'}
                          </td>
                          <td className="py-2 px-3 font-medium">
                            {r.scenario === 'BASELINE' ? (
                              <span className="text-slate-500">Reference</span>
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
                                  ? `${reduction.toFixed(1)}% lower time`
                                  : reduction < -0.5
                                    ? `${Math.abs(reduction).toFixed(1)}% higher time`
                                    : 'Similar (~0%)'}
                              </span>
                            ) : (
                              'N/A'
                            )}
                          </td>
                          <td className="py-2 px-3 text-slate-800">
                            {r.meanPeakDensityPpm2.toFixed(2)} p/m²
                          </td>
                          <td className="py-2 px-3 text-slate-700">
                            {r.completedRuns}/{r.iterations}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 rounded-lg bg-slate-50 border border-dashed border-slate-200">
              <p className="text-xs font-medium text-slate-700 max-w-sm">
                Run a multi-seed batch experiment to compare Baseline, Zoning, and Staggered
                evacuation times, peak densities, and queue waits.
              </p>
              <button
                type="button"
                onClick={onOpenBatchModal}
                className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Run 10-Iteration Comparison
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottleneck Analysis Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Where Congestion Occurred (Bottleneck Ranking)
            </h3>
            <p className="text-xs text-slate-500">
              Passages ranked by peak crowd density, queue depth, and duration above 2.0 persons/m²
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportBottlenecksCsv}
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Bottlenecks CSV
          </button>
        </div>

        {activeBottleneckRows.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-200">
            No passage traffic recorded yet. Start the simulation to track crowd density and queue bottlenecks.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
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
              <tbody className="divide-y divide-slate-200">
                {activeBottleneckRows.map((b) => (
                  <tr key={b.edgeId} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 tabular-nums">
                      #{b.rank}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{b.edgeLabel}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                          b.isStair
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-slate-100 text-slate-700'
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
                    <td className="py-2.5 px-3 font-semibold text-slate-900 tabular-nums">
                      {b.peakDensityPpm2.toFixed(2)} p/m²
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 tabular-nums">
                      {b.timeAbove2Ppm2S.toFixed(1)}s
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 tabular-nums">
                      {b.maxQueueLength} {b.maxQueueLength === 1 ? 'person' : 'people'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-xs">
                      <div className="font-medium text-slate-800">
                        {b.primaryConstrainingFactor}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {b.promptForReview}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
