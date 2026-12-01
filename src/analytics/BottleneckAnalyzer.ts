import { EdgeBottleneckMetric } from '../engine/metrics/MetricsCollector';

export type BottleneckSeverity = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';

export interface RankedBottleneck {
  rank: number;
  edgeId: string;
  edgeLabel: string;
  isStair: boolean;
  score: number;
  severity: BottleneckSeverity;
  peakDensityPpm2: number;
  timeAbove2Ppm2S: number;
  timeAbove3Ppm2S: number;
  maxQueueLength: number;
  totalWaitTimeS: number;
  primaryConstrainingFactor: string;
  promptForReview: string;
}

export class BottleneckAnalyzer {
  /**
   * Ranks building bottlenecks using composite multi-signal evidence
   * according to Section 11.6 of README.md.
   */
  public static rankBottlenecks(metrics: EdgeBottleneckMetric[]): RankedBottleneck[] {
    const scored = metrics.map((m) => {
      // Composite score weighting peak density, duration of critical congestion, and queue depth
      const densityScore = m.peakDensityPpm2 * 10;
      const durationScore = m.timeAbove3Ppm2S * 2 + m.timeAbove2Ppm2S * 0.5;
      const queueScore = m.maxQueueLength * 5;
      const totalScore = Math.round((densityScore + durationScore + queueScore) * 10) / 10;

      let severity: BottleneckSeverity = 'LOW';
      let primaryFactor = 'Normal free-flow movement';
      let prompt = 'No significant delay observed in this passage.';

      if (m.peakDensityPpm2 >= 3.0 || m.timeAbove3Ppm2S > 5) {
        severity = 'CRITICAL';
        primaryFactor = `Severe crowding (${m.peakDensityPpm2.toFixed(2)} persons/m²)`;
        prompt = m.isStair
          ? 'Review stairwell entrance capacity, stair width, or floor staggering to ease convergence.'
          : 'Rebalance zone routing or check upstream doorways feeding into this corridor.';
      } else if (m.maxQueueLength > 5 || m.peakDensityPpm2 >= 2.0) {
        severity = 'HIGH';
        primaryFactor =
          m.maxQueueLength > 5
            ? `Queue buildup (up to ${m.maxQueueLength} people waiting)`
            : `High density (${m.peakDensityPpm2.toFixed(2)} persons/m²)`;
        prompt = m.isStair
          ? 'Monitor stairwell entry merging across floors during peak discharge.'
          : 'Check converging room exits along this section for surge timing.';
      } else if (m.peakDensityPpm2 >= 1.0 || m.maxQueueLength > 0) {
        severity = 'MODERATE';
        primaryFactor = 'Moderate traffic flow';
        prompt = 'Mild slowing observed; generally within manageable flow limits.';
      }

      return {
        edgeId: m.edgeId,
        edgeLabel: m.edgeLabel,
        isStair: m.isStair,
        score: totalScore,
        severity,
        peakDensityPpm2: m.peakDensityPpm2,
        timeAbove2Ppm2S: m.timeAbove2Ppm2S,
        timeAbove3Ppm2S: m.timeAbove3Ppm2S,
        maxQueueLength: m.maxQueueLength,
        totalWaitTimeS: Math.round(m.totalWaitTimeS * 10) / 10,
        primaryConstrainingFactor: primaryFactor,
        promptForReview: prompt,
      };
    });

    // Sort by composite score descending
    scored.sort((a, b) => b.score - a.score);

    return scored.map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
  }
}
