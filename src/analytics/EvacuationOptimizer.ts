import { BuildingData, GraphNode } from '../types/graph';
import {
  OptimizationCandidate,
  OptimizationReport,
  BottleneckComparisonItem,
  RoomActionInstruction,
  StairwellLoadSummary,
} from '../types/results';
import { ScenarioType, SimulationConfig, DEFAULT_SIMULATION_CONSTANTS } from '../types/scenario';
import { Graph } from '../engine/graph/Graph';
import { Dijkstra, PathResult } from '../engine/graph/Dijkstra';
import { SimulationEngine } from '../engine/SimulationEngine';
import { EdgeBottleneckMetric } from '../engine/metrics/MetricsCollector';

export interface OptimizeParams {
  building: BuildingData;
  baseConfig: Partial<SimulationConfig>;
  seed?: number;
  timeStepS?: number;
  onProgress?: (progress: { completed: number; total: number; label: string }) => void;
}

interface RoomRouteSummary {
  room: GraphNode;
  occupants: number;
  baselinePath: PathResult | null;
  usesStair: boolean;
  baselineTargetId: string;
  baselineExitId: string;
  stairOptions: { stairwellId: string; distM: number; exitId: string }[];
  exitOptions: { exitId: string; distM: number }[];
}

interface CandidateDraft {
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
}

interface EvaluatedRun {
  candidate: OptimizationCandidate;
  edgeMetrics: EdgeBottleneckMetric[];
  roomTargets: Map<string, string>;
}

function getTargetIdFromPath(graph: Graph, path: PathResult | null): string {
  if (!path) return 'UNASSIGNED';
  for (const edgeId of path.edgeIds) {
    const edge = graph.getEdge(edgeId);
    if (edge?.isStair && edge.stairwellId) {
      return edge.stairwellId;
    }
  }
  const lastNodeId = path.path[path.path.length - 1];
  return lastNodeId ?? 'UNASSIGNED';
}

function getTerminalExitFromPath(path: PathResult | null): string {
  if (!path || path.path.length === 0) return 'UNASSIGNED';
  return path.path[path.path.length - 1];
}

function formatTargetLabel(graph: Graph, targetId: string): string {
  const exitNode = graph.getNode(targetId);
  if (exitNode && exitNode.type === 'EXIT') {
    return exitNode.label;
  }
  if (targetId.startsWith('stair_')) {
    return `Stairwell ${targetId.replace('stair_', '').toUpperCase()}`;
  }
  return targetId;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function calcDeltaPct(before: number, after: number): number {
  if (before <= 0) return 0;
  return round1(((before - after) / before) * 100);
}

export class EvacuationOptimizer {
  /**
   * Evaluates a single candidate strategy cleanly using the headless SimulationEngine.
   */
  private static evaluateCandidate(
    building: BuildingData,
    draft: CandidateDraft,
    baseConfig: Partial<SimulationConfig>,
    seed: number,
    timeStepS: number,
    roomMetaMap: Map<string, RoomRouteSummary>,
    baselineTimeS: number | null
  ): EvaluatedRun {
    const simConfig: SimulationConfig = {
      scenario: draft.scenario,
      timeStepS,
      playbackSpeed: 1,
      floorDelaysS: draft.floorDelaysS,
      zoneAssignments: draft.zoneAssignments,
      roomStairAssignments:
        Object.keys(draft.roomStairAssignments).length > 0
          ? draft.roomStairAssignments
          : undefined,
      roomExitAssignments:
        Object.keys(draft.roomExitAssignments).length > 0
          ? draft.roomExitAssignments
          : undefined,
      roomDelaysS:
        Object.keys(draft.roomDelaysS).length > 0 ? draft.roomDelaysS : undefined,
      randomSeed: seed,
      walkingSpeedMinMps: baseConfig.walkingSpeedMinMps,
      walkingSpeedMaxMps: baseConfig.walkingSpeedMaxMps,
      stairSpeedFactor: baseConfig.stairSpeedFactor,
      freeFlowDensityPpm2: baseConfig.freeFlowDensityPpm2,
      jamDensityPpm2: baseConfig.jamDensityPpm2,
      minSpeedFactor: baseConfig.minSpeedFactor,
      segmentLengthM: baseConfig.segmentLengthM,
      maxSimulationDurationS:
        baseConfig.maxSimulationDurationS ??
        DEFAULT_SIMULATION_CONSTANTS.DEFAULT_MAX_SIMULATION_DURATION_S,
    };

    const engine = new SimulationEngine(building, simConfig);
    const runRes = engine.runUntilComplete();
    const edgeMetrics = engine.getEdgeBottlenecks();

    const criticalEdgeCount = edgeMetrics.filter((e) => e.peakDensityPpm2 >= 3.0).length;
    const congestedEdgeCount = edgeMetrics.filter((e) => e.peakDensityPpm2 >= 2.0).length;
    const cumulativeCongestionS = round1(
      edgeMetrics.reduce((sum, e) => sum + e.timeAbove3Ppm2S * 2.0 + e.timeAbove2Ppm2S, 0)
    );
    const totalQueueDepth = edgeMetrics.reduce((sum, e) => sum + e.maxQueueLength, 0);

    const evacTime = runRes.totalEvacuationTimeS ?? 9999;
    // Enforce no-slowdown preference: any plan slower than 1.02x Baseline incurs strong penalty
    // so the top recommendation reduces bottlenecks WITHOUT delaying total evacuation.
    const slowdownPenalty =
      baselineTimeS && evacTime > baselineTimeS * 1.02
        ? (evacTime - baselineTimeS * 1.02) * 35.0
        : 0;

    const bottleneckScore = !runRes.completed
      ? 1_000_000 + evacTime
      : round1(
          criticalEdgeCount * 45 +
            congestedEdgeCount * 16 +
            cumulativeCongestionS * 0.9 +
            runRes.peakDensityPpm2 * 28 +
            runRes.maxIndividualWaitS * 2.5 +
            totalQueueDepth * 0.8 +
            evacTime * 1.2 +
            slowdownPenalty
        );

    const roomTargets = new Map<string, string>();
    for (const [roomId, meta] of roomMetaMap.entries()) {
      if (draft.roomExitAssignments[roomId]) {
        roomTargets.set(roomId, draft.roomExitAssignments[roomId]);
      } else if (draft.roomStairAssignments[roomId] && meta.usesStair) {
        roomTargets.set(roomId, draft.roomStairAssignments[roomId]);
      } else if (draft.scenario === 'ZONING' && meta.room.zoneId) {
        roomTargets.set(
          roomId,
          draft.zoneAssignments[meta.room.zoneId] ?? meta.baselineTargetId
        );
      } else {
        roomTargets.set(roomId, meta.baselineTargetId);
      }
    }

    return {
      candidate: {
        id: draft.id,
        name: draft.name,
        categoryLabel: draft.categoryLabel,
        description: draft.description,
        scenario: draft.scenario,
        floorDelaysS: { ...draft.floorDelaysS },
        zoneAssignments: { ...draft.zoneAssignments },
        roomStairAssignments: { ...draft.roomStairAssignments },
        roomExitAssignments: { ...draft.roomExitAssignments },
        roomDelaysS: { ...draft.roomDelaysS },
        completed: runRes.completed,
        totalEvacuationTimeS: runRes.totalEvacuationTimeS,
        peakDensityPpm2: runRes.peakDensityPpm2,
        maxIndividualWaitS: runRes.maxIndividualWaitS,
        meanQueueWaitS: runRes.meanQueueWaitS,
        criticalEdgeCount,
        congestedEdgeCount,
        cumulativeCongestionS,
        totalQueueDepth,
        bottleneckScore,
        timeSeries: runRes.timeSeries,
      },
      edgeMetrics,
      roomTargets,
    };
  }

  /**
   * Builds greedy balanced zone -> stairwell mapping balancing zone loads & path distances.
   */
  private static buildBalancedZoneAssignments(
    graph: Graph,
    roomMetaMap: Map<string, RoomRouteSummary>,
    stairwells: string[]
  ): Record<string, string> {
    const zones = graph.getZones();
    const result: Record<string, string> = {};
    if (zones.length === 0 || stairwells.length === 0) return result;

    const zoneOccupants = new Map<string, number>();
    const zoneAvgDist = new Map<string, Map<string, number>>();

    for (const z of zones) {
      const roomsInZone = Array.from(roomMetaMap.values()).filter((m) => m.room.zoneId === z);
      zoneOccupants.set(
        z,
        roomsInZone.reduce((s, m) => s + m.occupants, 0)
      );

      const distMap = new Map<string, number>();
      for (const sw of stairwells) {
        const reachable = roomsInZone.map(
          (m) => m.stairOptions.find((o) => o.stairwellId === sw)?.distM ?? 9999
        );
        const avg =
          reachable.length > 0
            ? reachable.reduce((a, b) => a + b, 0) / reachable.length
            : 9999;
        distMap.set(sw, avg);
      }
      zoneAvgDist.set(z, distMap);
    }

    const stairLoads = new Map<string, number>(stairwells.map((s) => [s, 0]));
    const sortedZones = [...zones].sort(
      (a, b) => (zoneOccupants.get(b) ?? 0) - (zoneOccupants.get(a) ?? 0)
    );

    for (const z of sortedZones) {
      const occ = zoneOccupants.get(z) ?? 0;
      const dists = zoneAvgDist.get(z)!;
      const minD = Math.min(...Array.from(dists.values()));

      let bestSw = stairwells[0];
      let bestCost = Infinity;
      for (const sw of stairwells) {
        const load = stairLoads.get(sw) ?? 0;
        const d = dists.get(sw) ?? 9999;
        if (d >= 9000) continue;
        const cost = load * 1.4 + (d - minD) * 4.5;
        if (cost < bestCost) {
          bestCost = cost;
          bestSw = sw;
        }
      }
      result[z] = bestSw;
      stairLoads.set(bestSw, (stairLoads.get(bestSw) ?? 0) + occ);
    }

    return result;
  }

  /**
   * Builds per-room load-balanced stairwell (or exit) assignment minimizing
   * target convergence while keeping detours minimal.
   */
  private static buildBalancedRoomRouting(
    roomMetaMap: Map<string, RoomRouteSummary>,
    stairwells: string[],
    exits: string[]
  ): {
    roomStairAssignments: Record<string, string>;
    roomExitAssignments: Record<string, string>;
  } {
    const roomStairAssignments: Record<string, string> = {};
    const roomExitAssignments: Record<string, string> = {};

    const stairRooms = Array.from(roomMetaMap.values()).filter((m) => m.usesStair);
    const directRooms = Array.from(roomMetaMap.values()).filter((m) => !m.usesStair);

    if (stairRooms.length > 0 && stairwells.length > 1) {
      const stairLoads = new Map<string, number>(stairwells.map((s) => [s, 0]));
      const sorted = [...stairRooms].sort((a, b) => {
        const gapA =
          a.stairOptions.length > 1
            ? a.stairOptions[1].distM - a.stairOptions[0].distM
            : 999;
        const gapB =
          b.stairOptions.length > 1
            ? b.stairOptions[1].distM - b.stairOptions[0].distM
            : 999;
        return gapB - gapA;
      });

      const totalStairOccupants = stairRooms.reduce((s, r) => s + r.occupants, 0);
      const targetAvgLoad = totalStairOccupants / stairwells.length;

      for (const meta of sorted) {
        if (meta.stairOptions.length === 0) continue;
        const shortest = meta.stairOptions[0].distM;
        let bestSw = meta.stairOptions[0].stairwellId;
        let bestCost = Infinity;

        for (const opt of meta.stairOptions) {
          const detour = opt.distM - shortest;
          if (detour > 35 && meta.stairOptions.length > 1) continue;
          const load = stairLoads.get(opt.stairwellId) ?? 0;
          const overloadPenalty = Math.max(0, load - targetAvgLoad * 0.85) * 1.1;
          const cost = load * 0.55 + overloadPenalty + detour * 3.0;
          if (cost < bestCost) {
            bestCost = cost;
            bestSw = opt.stairwellId;
          }
        }
        roomStairAssignments[meta.room.id] = bestSw;
        stairLoads.set(bestSw, (stairLoads.get(bestSw) ?? 0) + meta.occupants);
      }
    }

    if (stairRooms.length === 0 && directRooms.length > 0 && exits.length > 1) {
      const exitLoads = new Map<string, number>(exits.map((e) => [e, 0]));
      for (const meta of directRooms) {
        if (meta.exitOptions.length === 0) continue;
        const shortest = meta.exitOptions[0].distM;
        let bestEx = meta.exitOptions[0].exitId;
        let bestCost = Infinity;
        for (const opt of meta.exitOptions) {
          const detour = opt.distM - shortest;
          if (detour > 35) continue;
          const load = exitLoads.get(opt.exitId) ?? 0;
          const cost = load * 0.6 + detour * 3.0;
          if (cost < bestCost) {
            bestCost = cost;
            bestEx = opt.exitId;
          }
        }
        roomExitAssignments[meta.room.id] = bestEx;
        exitLoads.set(bestEx, (exitLoads.get(bestEx) ?? 0) + meta.occupants);
      }
    }

    return { roomStairAssignments, roomExitAssignments };
  }

  /**
   * Groups rooms by shared terminal Exit (so ground-floor streams & upper stair discharges
   * sharing the same exit door coordinate smoothly in nearest-to-exit wave order).
   */
  private static buildWaveSchedule(
    graph: Graph,
    roomMetaMap: Map<string, RoomRouteSummary>,
    roomStairAssignments: Record<string, string>,
    roomExitAssignments: Record<string, string>,
    waveGapS: number,
    roomsPerWave: number
  ): Record<string, number> {
    const groups = new Map<string, { roomId: string; floor: number; distM: number }[]>();

    for (const [roomId, meta] of roomMetaMap.entries()) {
      let exitKey = meta.baselineExitId;
      let distM = meta.baselinePath?.totalDistanceM ?? 0;

      if (roomExitAssignments[roomId]) {
        exitKey = roomExitAssignments[roomId];
        distM =
          meta.exitOptions.find((o) => o.exitId === exitKey)?.distM ?? distM;
      } else if (roomStairAssignments[roomId] && meta.usesStair) {
        const sw = roomStairAssignments[roomId];
        const match = meta.stairOptions.find((o) => o.stairwellId === sw);
        if (match) {
          exitKey = match.exitId;
          distM = match.distM;
        }
      }

      const list = groups.get(exitKey) ?? [];
      list.push({ roomId, floor: meta.room.floor, distM });
      groups.set(exitKey, list);
    }

    const delays: Record<string, number> = {};
    const minExitFloor = Math.min(...graph.getExits().map((e) => e.floor), 1);

    for (const entries of groups.values()) {
      entries.sort((a, b) => {
        const floorDistA = Math.abs(a.floor - minExitFloor);
        const floorDistB = Math.abs(b.floor - minExitFloor);
        if (floorDistA !== floorDistB) return floorDistA - floorDistB;
        if (Math.abs(a.distM - b.distM) > 0.2) return a.distM - b.distM;
        return a.roomId.localeCompare(b.roomId);
      });

      entries.forEach((item, idx) => {
        const waveIdx = Math.floor(idx / Math.max(1, roomsPerWave));
        delays[item.roomId] = waveIdx * waveGapS;
      });
    }

    return delays;
  }

  /**
   * Computes optimal evacuation routes & departure schedule minimizing congestion bottlenecks.
   */
  public static optimize(params: OptimizeParams): OptimizationReport {
    const graph = new Graph(params.building);
    const seed = params.seed ?? params.baseConfig.randomSeed ?? 1001;
    const exploreStepS = params.timeStepS ?? 0.4;
    const verifyStepS = 0.2;
    const stairwells = graph.getStairwells();
    const exits = graph.getExits().map((e) => e.id);
    const floors = [...(params.building.metadata.floors || [1, 2, 3])].sort((a, b) => a - b);
    const occupiedRooms = graph.getOccupiedRooms();
    const totalOccupants = occupiedRooms.reduce((s, r) => s + (r.initialOccupants ?? 0), 0);

    // Precompute reachable options for every occupied room
    const roomMetaMap = new Map<string, RoomRouteSummary>();
    for (const room of occupiedRooms) {
      const baselinePath = Dijkstra.findShortestPathToExit(graph, room.id);
      const usesStair =
        baselinePath?.edgeIds.some((id) => graph.getEdge(id)?.isStair === true) ??
        room.floor > 1;
      const baselineTargetId = getTargetIdFromPath(graph, baselinePath);
      const baselineExitId = getTerminalExitFromPath(baselinePath);

      const stairOptions: { stairwellId: string; distM: number; exitId: string }[] = [];
      if (usesStair) {
        for (const sw of stairwells) {
          const p = Dijkstra.findShortestPathWithStairwell(graph, room.id, sw);
          if (p) {
            stairOptions.push({
              stairwellId: sw,
              distM: p.totalDistanceM,
              exitId: getTerminalExitFromPath(p),
            });
          }
        }
        stairOptions.sort((a, b) => a.distM - b.distM);
      }

      const exitOptions: { exitId: string; distM: number }[] = [];
      for (const exId of exits) {
        const p = Dijkstra.findShortestPathToSpecificExit(graph, room.id, exId);
        if (p) exitOptions.push({ exitId: exId, distM: p.totalDistanceM });
      }
      exitOptions.sort((a, b) => a.distM - b.distM);

      roomMetaMap.set(room.id, {
        room,
        occupants: room.initialOccupants ?? 0,
        baselinePath,
        usesStair,
        baselineTargetId,
        baselineExitId,
        stairOptions,
        exitOptions,
      });
    }

    const zeroFloorDelays: Record<number, number> = {};
    floors.forEach((f) => {
      zeroFloorDelays[f] = 0;
    });

    const balancedZones = this.buildBalancedZoneAssignments(graph, roomMetaMap, stairwells);
    const {
      roomStairAssignments: balancedRoomStairs,
      roomExitAssignments: balancedRoomExits,
    } = this.buildBalancedRoomRouting(roomMetaMap, stairwells, exits);

    const hasBalancedRoomDiff =
      Object.keys(balancedRoomStairs).length > 0 || Object.keys(balancedRoomExits).length > 0;

    // Assemble focused candidate strategies covering spatial, phased-floor, and wave-metered control
    const drafts: CandidateDraft[] = [];

    drafts.push({
      id: 'baseline-shortest',
      name: 'Baseline (Simultaneous Shortest Path)',
      categoryLabel: 'Baseline',
      description: 'All rooms depart immediately along their shortest exit route.',
      scenario: 'BASELINE',
      floorDelaysS: { ...zeroFloorDelays },
      zoneAssignments: { ...(params.baseConfig.zoneAssignments ?? {}) },
      roomStairAssignments: {},
      roomExitAssignments: {},
      roomDelaysS: {},
    });

    if (graph.getZones().length > 0 && stairwells.length > 1) {
      drafts.push({
        id: 'balanced-zoning',
        name: 'Balanced Zone Routing',
        categoryLabel: 'Zoning',
        description: 'Reassigns entire building zones across stairwells to equalize occupant share.',
        scenario: 'ZONING',
        floorDelaysS: { ...zeroFloorDelays },
        zoneAssignments: balancedZones,
        roomStairAssignments: {},
        roomExitAssignments: {},
        roomDelaysS: {},
      });
    }

    if (hasBalancedRoomDiff) {
      drafts.push({
        id: 'balanced-room-routing',
        name: 'Balanced Stairwell Re-Routing',
        categoryLabel: 'Balanced Routing',
        description:
          'Shifts boundary rooms from overloaded stairwells to underused corridors & exits.',
        scenario: 'ZONING',
        floorDelaysS: { ...zeroFloorDelays },
        zoneAssignments: { ...(params.baseConfig.zoneAssignments ?? {}) },
        roomStairAssignments: balancedRoomStairs,
        roomExitAssignments: balancedRoomExits,
        roomDelaysS: {},
      });
    }

    if (floors.length > 1) {
      for (const stepS of [20, 35]) {
        const fDelays: Record<number, number> = {};
        floors.forEach((f, idx) => {
          fDelays[f] = idx * stepS;
        });

        drafts.push({
          id: `staggered-floor-${stepS}`,
          name: `Phased Floors (+${stepS}s/floor)`,
          categoryLabel: 'Phased Floors',
          description: `Releases lower floors first with +${stepS}s staggering per upper floor.`,
          scenario: 'STAGGERED',
          floorDelaysS: fDelays,
          zoneAssignments: { ...(params.baseConfig.zoneAssignments ?? {}) },
          roomStairAssignments: hasBalancedRoomDiff ? balancedRoomStairs : {},
          roomExitAssignments: hasBalancedRoomDiff ? balancedRoomExits : {},
          roomDelaysS: {},
        });
      }
    }

    const stairMap = hasBalancedRoomDiff ? balancedRoomStairs : {};
    const exitMap = hasBalancedRoomDiff ? balancedRoomExits : {};
    const waveConfigs = [
      { gapS: 10, perWave: 2, label: '2-Room Waves (+10s)' },
      { gapS: 14, perWave: 1, label: 'Single-Room Waves (+14s)' },
      { gapS: 18, perWave: 1, label: 'Balanced Waves (+18s)' },
      { gapS: 22, perWave: 1, label: 'Low-Density Waves (+22s)' },
      { gapS: 26, perWave: 1, label: 'Queue-Minimal Waves (+26s)' },
    ];

    for (const wc of waveConfigs) {
      const waveDelays = this.buildWaveSchedule(
        graph,
        roomMetaMap,
        stairMap,
        exitMap,
        wc.gapS,
        wc.perWave
      );

      drafts.push({
        id: `wave-balanced-${wc.perWave}-${wc.gapS}`,
        name: `Coordinated Escape (${wc.label})`,
        categoryLabel: 'Least-Bottleneck Plan',
        description:
          'Balances exit & stairwell load and dispatches rooms sequentially from closest-to-exit outward.',
        scenario: 'STAGGERED',
        floorDelaysS: { ...zeroFloorDelays },
        zoneAssignments: { ...(params.baseConfig.zoneAssignments ?? {}) },
        roomStairAssignments: stairMap,
        roomExitAssignments: exitMap,
        roomDelaysS: waveDelays,
      });
    }

    // Evaluate all candidates quickly, then verify Baseline & Top Winner at exact 0.2s resolution
    const totalSteps = drafts.length + 2;
    const evaluatedRuns: EvaluatedRun[] = [];

    params.onProgress?.({ completed: 0, total: totalSteps, label: drafts[0].name });
    const baselineExplore = this.evaluateCandidate(
      params.building,
      drafts[0],
      params.baseConfig,
      seed,
      exploreStepS,
      roomMetaMap,
      null
    );
    evaluatedRuns.push(baselineExplore);
    const baselineTimeS = baselineExplore.candidate.totalEvacuationTimeS;

    for (let i = 1; i < drafts.length; i++) {
      const draft = drafts[i];
      params.onProgress?.({ completed: i, total: totalSteps, label: `Testing ${draft.name}` });
      const ev = this.evaluateCandidate(
        params.building,
        draft,
        params.baseConfig,
        seed,
        exploreStepS,
        roomMetaMap,
        baselineTimeS
      );
      evaluatedRuns.push(ev);
    }

    const rankedExplore = [...evaluatedRuns].sort(
      (a, b) => a.candidate.bottleneckScore - b.candidate.bottleneckScore
    );
    const topDraft = drafts.find((d) => d.id === rankedExplore[0].candidate.id) ?? drafts[0];

    params.onProgress?.({
      completed: drafts.length,
      total: totalSteps,
      label: 'Verifying Baseline accuracy',
    });
    const verifiedBaseline = this.evaluateCandidate(
      params.building,
      drafts[0],
      params.baseConfig,
      seed,
      verifyStepS,
      roomMetaMap,
      null
    );

    params.onProgress?.({
      completed: drafts.length + 1,
      total: totalSteps,
      label: `Verifying ${topDraft.name}`,
    });
    const verifiedWinner =
      topDraft.id === drafts[0].id
        ? verifiedBaseline
        : this.evaluateCandidate(
            params.building,
            topDraft,
            params.baseConfig,
            seed,
            verifyStepS,
            roomMetaMap,
            verifiedBaseline.candidate.totalEvacuationTimeS
          );

    params.onProgress?.({
      completed: totalSteps,
      total: totalSteps,
      label: 'Optimization complete',
    });

    const finalCandidates = rankedExplore.map((entry) => {
      if (entry.candidate.id === verifiedBaseline.candidate.id) {
        return verifiedBaseline.candidate;
      }
      if (entry.candidate.id === verifiedWinner.candidate.id) {
        return verifiedWinner.candidate;
      }
      return entry.candidate;
    });

    const beforeLoads = new Map<string, number>();
    const afterLoads = new Map<string, number>();
    for (const [roomId, meta] of roomMetaMap.entries()) {
      const bTarget = verifiedBaseline.roomTargets.get(roomId) ?? meta.baselineTargetId;
      const aTarget = verifiedWinner.roomTargets.get(roomId) ?? bTarget;
      beforeLoads.set(bTarget, (beforeLoads.get(bTarget) ?? 0) + meta.occupants);
      afterLoads.set(aTarget, (afterLoads.get(aTarget) ?? 0) + meta.occupants);
    }

    const allTargetIds = Array.from(
      new Set([...beforeLoads.keys(), ...afterLoads.keys()])
    ).sort();

    const stairwellLoads: StairwellLoadSummary[] = allTargetIds.map((id) => ({
      stairwellId: id,
      label: formatTargetLabel(graph, id),
      beforeOccupants: beforeLoads.get(id) ?? 0,
      afterOccupants: afterLoads.get(id) ?? 0,
    }));

    const uniqueDelays = Array.from(
      new Set(
        occupiedRooms.map((r) => {
          const flDelay =
            verifiedWinner.candidate.scenario === 'STAGGERED'
              ? verifiedWinner.candidate.floorDelaysS[r.floor] ?? 0
              : 0;
          return flDelay + (verifiedWinner.candidate.roomDelaysS[r.id] ?? 0);
        })
      )
    ).sort((a, b) => a - b);

    const roomInstructions: RoomActionInstruction[] = occupiedRooms
      .map((room) => {
        const meta = roomMetaMap.get(room.id)!;
        const bTarget = verifiedBaseline.roomTargets.get(room.id) ?? meta.baselineTargetId;
        const aTarget = verifiedWinner.roomTargets.get(room.id) ?? bTarget;
        const flDelay =
          verifiedWinner.candidate.scenario === 'STAGGERED'
            ? verifiedWinner.candidate.floorDelaysS[room.floor] ?? 0
            : 0;
        const delayS = flDelay + (verifiedWinner.candidate.roomDelaysS[room.id] ?? 0);

        return {
          roomId: room.id,
          roomLabel: room.label,
          floor: room.floor,
          occupants: meta.occupants,
          beforeTargetLabel: formatTargetLabel(graph, bTarget),
          afterTargetLabel: formatTargetLabel(graph, aTarget),
          changedRoute: bTarget !== aTarget,
          recommendedDelayS: delayS,
          waveIndex: uniqueDelays.indexOf(delayS) + 1,
        };
      })
      .sort((a, b) => {
        if (a.recommendedDelayS !== b.recommendedDelayS) {
          return a.recommendedDelayS - b.recommendedDelayS;
        }
        if (a.floor !== b.floor) return a.floor - b.floor;
        return a.roomLabel.localeCompare(b.roomLabel);
      });

    const afterEdgeMap = new Map(verifiedWinner.edgeMetrics.map((m) => [m.edgeId, m]));
    const topBaselineBottlenecks = [...verifiedBaseline.edgeMetrics]
      .filter((e) => e.peakDensityPpm2 >= 1.5 || e.maxQueueLength > 0)
      .sort((a, b) => {
        const sa = a.peakDensityPpm2 * 10 + a.timeAbove2Ppm2S + a.maxQueueLength * 5;
        const sb = b.peakDensityPpm2 * 10 + b.timeAbove2Ppm2S + b.maxQueueLength * 5;
        return sb - sa;
      })
      .slice(0, 10);

    const bottleneckComparisons: BottleneckComparisonItem[] = topBaselineBottlenecks.map(
      (before) => {
        const after = afterEdgeMap.get(before.edgeId);
        const afterPeak = after?.peakDensityPpm2 ?? 0;
        const afterQueue = after?.maxQueueLength ?? 0;
        const afterTime2 = after?.timeAbove2Ppm2S ?? 0;

        let status: BottleneckComparisonItem['status'] = 'UNCHANGED';
        if (afterPeak < 1.0 && afterQueue === 0) {
          status = 'RESOLVED';
        } else if (before.peakDensityPpm2 >= 2.0 && afterPeak < 2.0) {
          status = 'RELIEVED';
        } else if (
          afterPeak < before.peakDensityPpm2 - 0.1 ||
          afterQueue < before.maxQueueLength ||
          afterTime2 < before.timeAbove2Ppm2S - 1.0
        ) {
          status = 'IMPROVED';
        }

        return {
          edgeId: before.edgeId,
          edgeLabel: before.edgeLabel,
          isStair: before.isStair,
          beforePeakDensityPpm2: round2(before.peakDensityPpm2),
          afterPeakDensityPpm2: round2(afterPeak),
          beforeMaxQueue: before.maxQueueLength,
          afterMaxQueue: afterQueue,
          beforeTimeAbove2S: round1(before.timeAbove2Ppm2S),
          afterTimeAbove2S: round1(afterTime2),
          status,
        };
      }
    );

    const baseCand = verifiedBaseline.candidate;
    const recCand = verifiedWinner.candidate;

    return {
      seed,
      buildingId: params.building.metadata.id,
      buildingName: params.building.metadata.name,
      totalOccupants,
      baseline: baseCand,
      recommended: recCand,
      candidates: finalCandidates,
      stairwellLoads,
      roomInstructions,
      bottleneckComparisons,
      improvements: {
        peakDensityDeltaPct: calcDeltaPct(baseCand.peakDensityPpm2, recCand.peakDensityPpm2),
        waitTimeDeltaPct: calcDeltaPct(baseCand.maxIndividualWaitS, recCand.maxIndividualWaitS),
        congestedEdgesBefore: baseCand.congestedEdgeCount,
        congestedEdgesAfter: recCand.congestedEdgeCount,
        criticalEdgesBefore: baseCand.criticalEdgeCount,
        criticalEdgesAfter: recCand.criticalEdgeCount,
        evacuationTimeDeltaPct: calcDeltaPct(
          baseCand.totalEvacuationTimeS ?? 0,
          recCand.totalEvacuationTimeS ?? 0
        ),
      },
    };
  }
}
