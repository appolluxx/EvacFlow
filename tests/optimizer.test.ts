import { describe, it, expect } from 'vitest';
import {
  building6Model,
  BUILDING6_ZONE_ASSIGNMENTS,
  BUILDING6_FLOOR_DELAYS,
} from '../src/data/building6Model';
import {
  defaultSchoolBuilding,
  DEFAULT_ZONE_ASSIGNMENTS,
  DEFAULT_FLOOR_DELAYS,
} from '../src/data/defaultSchoolBuilding';
import { EvacuationOptimizer } from '../src/analytics/EvacuationOptimizer';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { CsvExporter } from '../src/utils/exportCsv';

describe('EvacuationOptimizer', () => {
  it('reduces congestion bottlenecks and queue wait on Building 6 while evacuating all 875 occupants', () => {
    const report = EvacuationOptimizer.optimize({
      building: building6Model,
      baseConfig: {
        zoneAssignments: BUILDING6_ZONE_ASSIGNMENTS,
        floorDelaysS: BUILDING6_FLOOR_DELAYS,
        randomSeed: 1001,
      },
      seed: 1001,
    });

    expect(report.recommended.completed).toBe(true);
    expect(report.recommended.bottleneckScore).toBeLessThanOrEqual(
      report.baseline.bottleneckScore
    );
    expect(report.recommended.maxIndividualWaitS).toBeLessThan(
      report.baseline.maxIndividualWaitS
    );
    expect(report.stairwellLoads.length).toBe(4);
    expect(report.roomInstructions.length).toBe(35);
    expect(report.bottleneckComparisons.length).toBeGreaterThan(0);

    // Replaying the recommended config in SimulationEngine matches identically
    const replay = new SimulationEngine(building6Model, {
      scenario: report.recommended.scenario,
      timeStepS: 0.2,
      playbackSpeed: 1,
      floorDelaysS: report.recommended.floorDelaysS,
      zoneAssignments: report.recommended.zoneAssignments,
      roomStairAssignments: report.recommended.roomStairAssignments,
      roomExitAssignments: report.recommended.roomExitAssignments,
      roomDelaysS: report.recommended.roomDelaysS,
      randomSeed: 1001,
    });
    const res = replay.runUntilComplete();
    expect(res.completed).toBe(true);
    expect(res.evacuatedCount).toBe(875);
    expect(res.totalEvacuationTimeS).toBe(report.recommended.totalEvacuationTimeS);

    const csv = CsvExporter.exportOptimizationPlanCsv(report);
    expect(csv).toContain('Wave,Departure Delay (s),Floor,Room ID');
    expect(csv).toContain('R_621');
  }, 20000);

  it('reduces bottlenecks on Standard 3-Story School while evacuating all 756 occupants', () => {
    const report = EvacuationOptimizer.optimize({
      building: defaultSchoolBuilding,
      baseConfig: {
        zoneAssignments: DEFAULT_ZONE_ASSIGNMENTS,
        floorDelaysS: DEFAULT_FLOOR_DELAYS,
        randomSeed: 1001,
      },
      seed: 1001,
    });

    expect(report.recommended.completed).toBe(true);
    expect(report.recommended.bottleneckScore).toBeLessThanOrEqual(
      report.baseline.bottleneckScore
    );
    expect(report.recommended.maxIndividualWaitS).toBeLessThan(
      report.baseline.maxIndividualWaitS
    );
    expect(report.roomInstructions.length).toBe(21);
  }, 20000);
});
