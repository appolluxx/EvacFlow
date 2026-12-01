/**
 * Result and validation types for EvacFlow
 */

import { ScenarioType } from './scenario';

export type ValidationSeverity = 'ERROR' | 'WARNING';

export interface ValidationIssue {
  severity: ValidationSeverity;
  code: string;
  message: string;
  nodeId?: string;
  edgeId?: string;
  zoneId?: string;
  stairwellId?: string;
}

export interface ValidationResult {
  isValid: boolean;
  issues: ValidationIssue[];
}

export interface SimulationMetrics {
  timeS: number;
  evacuatedCount: number;
  totalOccupants: number;
  waitingCount: number;
  movingCount: number;
  queuedCount: number;
  unassignedCount: number;
  activeBottlenecks: number;
  currentDensityPpm2: number;
  peakDensityPpm2: number;
  maxIndividualWaitS: number;
  meanQueueWaitS: number;
}

export interface RunResult {
  runId: string;
  scenario: ScenarioType;
  seed: number;
  completed: boolean;
  totalEvacuationTimeS: number | null;
  peakDensityPpm2: number;
  maxIndividualWaitS: number;
  meanQueueWaitS: number;
  evacuatedCount: number;
  totalOccupants: number;
  timeSeries: { timeS: number; evacuatedCount: number }[];
  failureReason?: string;
}

export interface BatchResult {
  scenario: ScenarioType;
  iterations: number;
  completedRuns: number;
  meanEvacuationTimeS: number | null;
  sdEvacuationTimeS: number | null;
  meanPeakDensityPpm2: number;
  sdPeakDensityPpm2: number;
  meanMaxWaitS: number;
  runs: RunResult[];
}

export interface StairwellLoadSummary {
  stairwellId: string;
  label: string;
  beforeOccupants: number;
  afterOccupants: number;
}

export interface RoomActionInstruction {
  roomId: string;
  roomLabel: string;
  floor: number;
  occupants: number;
  beforeTargetLabel: string;
  afterTargetLabel: string;
  changedRoute: boolean;
  recommendedDelayS: number;
  waveIndex: number;
}

export interface BottleneckComparisonItem {
  edgeId: string;
  edgeLabel: string;
  isStair: boolean;
  beforePeakDensityPpm2: number;
  afterPeakDensityPpm2: number;
  beforeMaxQueue: number;
  afterMaxQueue: number;
  beforeTimeAbove2S: number;
  afterTimeAbove2S: number;
  status: 'RESOLVED' | 'RELIEVED' | 'IMPROVED' | 'UNCHANGED';
}

export interface OptimizationCandidate {
  id: string;
  name: string;
  categoryLabel: string;
  description: string;
  scenario: ScenarioType;
  floorDelaysS: Record<number, number>;
  zoneAssignments: Record<string, string>;
  roomStairAssignments: Record<string, string>;
  roomExitAssignments: Record<string, string>;
  roomDelaysS: Record<string, number>;
  completed: boolean;
  totalEvacuationTimeS: number | null;
  peakDensityPpm2: number;
  maxIndividualWaitS: number;
  meanQueueWaitS: number;
  criticalEdgeCount: number;
  congestedEdgeCount: number;
  cumulativeCongestionS: number;
  totalQueueDepth: number;
  bottleneckScore: number;
  timeSeries: { timeS: number; evacuatedCount: number }[];
}

export interface OptimizationReport {
  seed: number;
  buildingId: string;
  buildingName: string;
  totalOccupants: number;
  baseline: OptimizationCandidate;
  recommended: OptimizationCandidate;
  candidates: OptimizationCandidate[]; // Sorted best-first (lowest bottleneck burden)
  stairwellLoads: StairwellLoadSummary[];
  roomInstructions: RoomActionInstruction[];
  bottleneckComparisons: BottleneckComparisonItem[];
  improvements: {
    peakDensityDeltaPct: number;
    waitTimeDeltaPct: number;
    congestedEdgesBefore: number;
    congestedEdgesAfter: number;
    criticalEdgesBefore: number;
    criticalEdgesAfter: number;
    evacuationTimeDeltaPct: number;
  };
}

