import { Graph } from '../graph/Graph';
import { Dijkstra, PathResult } from '../graph/Dijkstra';
import { SimulationConfig } from '../../types/scenario';
import { Agent } from '../../types/agent';

export interface RouteAssignment {
  agentId: string;
  route: PathResult | null;
  releaseDelayS: number;
  isAssigned: boolean;
  unassignedReason?: string;
}

function pathUsesStair(graph: Graph, route: PathResult | null): boolean {
  if (!route) return false;
  return route.edgeIds.some((id) => graph.getEdge(id)?.isStair === true);
}

export class RouteGenerator {
  /**
   * Generates route assignments and release delays for a collection of agents
   * according to scenario rules (Baseline / Zoning / Staggered) plus optional
   * per-room stairwell/exit routing and metered wave delays from the optimizer.
   */
  public static assignRoutes(
    graph: Graph,
    agents: Agent[],
    config: SimulationConfig
  ): Map<string, RouteAssignment> {
    const assignments = new Map<string, RouteAssignment>();

    const baselineCache = new Map<string, PathResult | null>();
    const stairCache = new Map<string, PathResult | null>();
    const exitCache = new Map<string, PathResult | null>();

    const getBaselineRoute = (originId: string): PathResult | null => {
      let route = baselineCache.get(originId);
      if (route === undefined) {
        route = Dijkstra.findShortestPathToExit(graph, originId);
        baselineCache.set(originId, route);
      }
      return route;
    };

    const getStairRoute = (originId: string, stairwellId: string): PathResult | null => {
      const key = `${originId}:${stairwellId}`;
      let route = stairCache.get(key);
      if (route === undefined) {
        route = Dijkstra.findShortestPathWithStairwell(graph, originId, stairwellId);
        stairCache.set(key, route);
      }
      return route;
    };

    const getExitRoute = (originId: string, exitId: string): PathResult | null => {
      const key = `${originId}:${exitId}`;
      let route = exitCache.get(key);
      if (route === undefined) {
        route = Dijkstra.findShortestPathToSpecificExit(graph, originId, exitId);
        exitCache.set(key, route);
      }
      return route;
    };

    for (const agent of agents) {
      const originNode = graph.getNode(agent.originNodeId);
      if (!originNode) {
        assignments.set(agent.id, {
          agentId: agent.id,
          route: null,
          releaseDelayS: agent.reactionDelayS,
          isAssigned: false,
          unassignedReason: `Origin node "${agent.originNodeId}" not found in building graph.`,
        });
        continue;
      }

      const roomDelayS = config.roomDelaysS?.[originNode.id] ?? 0;
      const roomExitOverride = config.roomExitAssignments?.[originNode.id];
      const roomStairOverride = config.roomStairAssignments?.[originNode.id];

      // 1. Determine route (per-room overrides take priority when valid)
      let route: PathResult | null = null;
      let unassignedReason: string | undefined;

      if (roomExitOverride) {
        route = getExitRoute(originNode.id, roomExitOverride);
        if (!route) {
          unassignedReason = `No route to assigned exit "${roomExitOverride}".`;
        }
      } else if (roomStairOverride) {
        const directRoute = getBaselineRoute(originNode.id);
        if (originNode.floor > 1 || pathUsesStair(graph, directRoute)) {
          route = getStairRoute(originNode.id, roomStairOverride);
          if (!route) {
            unassignedReason = `No route through assigned stairwell "${roomStairOverride}" to exit.`;
          }
        } else {
          route = directRoute;
          if (!route) unassignedReason = 'No valid path to an exit found.';
        }
      } else if (config.scenario === 'ZONING') {
        const zoneId = originNode.zoneId;
        const assignedStairwell = zoneId ? config.zoneAssignments[zoneId] : undefined;

        if (!assignedStairwell) {
          assignments.set(agent.id, {
            agentId: agent.id,
            route: null,
            releaseDelayS: Math.max(0, agent.reactionDelayS + roomDelayS),
            isAssigned: false,
            unassignedReason: `Zone "${zoneId || 'unspecified'}" has no assigned stairwell in configuration.`,
          });
          continue;
        }

        route = getStairRoute(originNode.id, assignedStairwell);
        if (!route) {
          unassignedReason = `No route through assigned stairwell "${assignedStairwell}" to exit.`;
        }
      } else {
        route = getBaselineRoute(originNode.id);
        if (!route) {
          unassignedReason = 'No valid path to an exit found.';
        }
      }

      // 2. Determine release delay
      const floorDelayS =
        config.scenario === 'STAGGERED' ? (config.floorDelaysS[agent.originFloor] ?? 0) : 0;
      const totalDelay = Math.max(0, agent.reactionDelayS + floorDelayS + roomDelayS);

      assignments.set(agent.id, {
        agentId: agent.id,
        route,
        releaseDelayS: totalDelay,
        isAssigned: route !== null,
        unassignedReason,
      });
    }

    return assignments;
  }
}
