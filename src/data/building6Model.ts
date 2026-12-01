import { BuildingData, GraphNode, GraphEdge } from '../types/graph';

/**
 * Building 6 — 4-Zone Courtyard Model
 * Synthetic 3-story architectural layout inspired by a courtyard school evacuation schematic.
 *
 * All coordinates (x, y) and edge lengths are stored in SI meters (108m x 64m footprint):
 * - North Corridor Spine: y = 14.0 m (between Floor 3 outer rooms y=8.5 and Floor 2 inner rooms y=19.5)
 * - South Corridor Spine: y = 54.0 m (between Floor 2 inner rooms y=48.5 and Floor 3 outer rooms y=59.5)
 * - West Corridor Spine:  x = 23.0 m (between Floor 3 outer rooms x=18.5 and Floor 2 inner rooms x=27.5)
 * - East Corridor Spine:  x = 82.0 m (between Floor 2 inner rooms x=77.5 and Floor 3 outer rooms x=86.5)
 *
 * 4 Evacuation Zones:
 * - ZONE_GREEN  (Exit 2 -> West Courtyard): Rooms 621-623, 6217, 631-633, 6318
 * - ZONE_BLUE   (Exit 3 -> Sports Field):   Rooms 624-626, 634-636
 * - ZONE_PINK   (Exit 1 -> West Courtyard): Rooms 6215-6216, 6312-6317
 * - ZONE_ORANGE (Exit 4 -> Sports Field):   Rooms 627-629, 637-639, 6210-6214, 6310-6311
 */

export const BUILDING6_METADATA = {
  id: 'building-6-courtyard-model',
  name: 'Courtyard 4-Zone School Model (Building 6 Layout)',
  version: '4.0.0',
  source: 'SYNTHETIC_MOCK' as const,
  description:
    'Synthetic 3-story courtyard building model with 4 evacuation zones, 4 stairwells, and 4 ground exits leading to two assembly areas.',
  floors: [1, 2, 3],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

export const BUILDING6_ZONE_ASSIGNMENTS: Record<string, string> = {
  ZONE_PINK: 'stair_sw',
  ZONE_GREEN: 'stair_nw',
  ZONE_BLUE: 'stair_ne',
  ZONE_ORANGE: 'stair_se',
};

export const BUILDING6_FLOOR_DELAYS: Record<number, number> = {
  1: 0,
  2: 20,
  3: 50,
};

function distM(x1: number, y1: number, x2: number, y2: number): number {
  return Math.max(0.5, Math.round(Math.hypot(x2 - x1, y2 - y1) * 10) / 10);
}

export function createBuilding6Model(): BuildingData {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodePos = new Map<string, { x: number; y: number }>();

  const addNode = (node: GraphNode) => {
    nodes.push(node);
    nodePos.set(node.id, { x: node.x, y: node.y });
  };

  const addEdge = (
    id: string,
    from: string,
    to: string,
    widthM: number,
    isStair = false,
    stairwellId?: string,
    overrideLengthM?: number
  ) => {
    const p1 = nodePos.get(from);
    const p2 = nodePos.get(to);
    const lengthM =
      overrideLengthM ?? (p1 && p2 ? distM(p1.x, p1.y, p2.x, p2.y) : 5.0);

    edges.push({
      id,
      from,
      to,
      lengthM,
      widthM,
      direction: 'BIDIRECTIONAL',
      isStair,
      stairwellId,
    });
  };

  const floors = [1, 2, 3];

  // ========================================================
  // 1. CORRIDOR RING & STAIRWELL LANDINGS (FLOORS 1, 2, 3)
  // ========================================================
  for (const floor of floors) {
    // North Corridor nodes along y = 14.0 (from x=20.0 to x=82.0)
    const northPoints = [
      { id: `B6_CN_${floor}_1`, label: `North Corridor West (Fl.${floor})`, x: 20.0, type: 'CORRIDOR' as const },
      { id: `B6_C_NW_${floor}`, label: `NW Corridor Junction (Fl.${floor})`, x: 23.0, type: 'JUNCTION' as const },
      { id: `B6_J_NW_${floor}`, label: `NW Stair Access (Fl.${floor})`, x: 26.8, type: 'JUNCTION' as const },
      { id: `B6_CN_${floor}_2`, label: `North Corridor 2 (Fl.${floor})`, x: 34.0, type: 'CORRIDOR' as const },
      { id: `B6_CN_${floor}_3`, label: `North Corridor 3 (Fl.${floor})`, x: 41.5, type: 'CORRIDOR' as const },
      { id: `B6_CN_${floor}_4`, label: `North Corridor 4 (Fl.${floor})`, x: 49.0, type: 'CORRIDOR' as const },
      { id: `B6_CN_${floor}_5`, label: `North Corridor 5 (Fl.${floor})`, x: 56.5, type: 'CORRIDOR' as const },
      { id: `B6_CN_${floor}_6`, label: `North Corridor 6 (Fl.${floor})`, x: 64.0, type: 'CORRIDOR' as const },
      { id: `B6_J_NE_${floor}`, label: `NE Stair Access (Fl.${floor})`, x: 71.2, type: 'JUNCTION' as const },
      { id: `B6_C_NE_${floor}`, label: `NE Corridor Junction (Fl.${floor})`, x: 82.0, type: 'JUNCTION' as const },
    ];

    for (const pt of northPoints) {
      addNode({ id: pt.id, label: pt.label, floor, x: pt.x, y: 14.0, type: pt.type });
    }
    for (let i = 0; i < northPoints.length - 1; i++) {
      addEdge(`B6_EN_${floor}_${i}`, northPoints[i].id, northPoints[i + 1].id, 2.5);
    }

    // South Corridor nodes along y = 54.0 (from x=20.0 to x=82.0)
    const southPoints = [
      { id: `B6_CS_${floor}_1`, label: `South Corridor West (Fl.${floor})`, x: 20.0, type: 'CORRIDOR' as const },
      { id: `B6_C_SW_${floor}`, label: `SW Corridor Junction (Fl.${floor})`, x: 23.0, type: 'JUNCTION' as const },
      { id: `B6_J_SW_${floor}`, label: `SW Stair Access (Fl.${floor})`, x: 26.8, type: 'JUNCTION' as const },
      { id: `B6_CS_${floor}_2`, label: `South Corridor 2 (Fl.${floor})`, x: 34.0, type: 'CORRIDOR' as const },
      { id: `B6_CS_${floor}_3`, label: `South Corridor 3 (Fl.${floor})`, x: 41.5, type: 'CORRIDOR' as const },
      { id: `B6_CS_${floor}_4`, label: `South Corridor 4 (Fl.${floor})`, x: 49.0, type: 'CORRIDOR' as const },
      { id: `B6_CS_${floor}_5`, label: `South Corridor 5 (Fl.${floor})`, x: 56.5, type: 'CORRIDOR' as const },
      { id: `B6_CS_${floor}_6`, label: `South Corridor 6 (Fl.${floor})`, x: 64.0, type: 'CORRIDOR' as const },
      { id: `B6_J_SE_${floor}`, label: `SE Stair Access (Fl.${floor})`, x: 71.2, type: 'JUNCTION' as const },
      { id: `B6_C_SE_${floor}`, label: `SE Corridor Junction (Fl.${floor})`, x: 82.0, type: 'JUNCTION' as const },
    ];

    for (const pt of southPoints) {
      addNode({ id: pt.id, label: pt.label, floor, x: pt.x, y: 54.0, type: pt.type });
    }
    for (let i = 0; i < southPoints.length - 1; i++) {
      addEdge(`B6_ES_${floor}_${i}`, southPoints[i].id, southPoints[i + 1].id, 2.5);
    }

    // West Corridor nodes along x = 23.0 (from y=14.0 to y=54.0)
    const westY = [27.5, 34.0, 40.5];
    const westChain = [`B6_C_NW_${floor}`];
    for (let i = 0; i < westY.length; i++) {
      const id = `B6_CW_${floor}_${i + 1}`;
      addNode({ id, label: `West Corridor ${i + 1} (Fl.${floor})`, floor, x: 23.0, y: westY[i], type: 'CORRIDOR' });
      westChain.push(id);
    }
    westChain.push(`B6_C_SW_${floor}`);
    for (let i = 0; i < westChain.length - 1; i++) {
      addEdge(`B6_EW_${floor}_${i}`, westChain[i], westChain[i + 1], 2.5);
    }

    // East Corridor nodes along x = 82.0 (from y=14.0 to y=54.0)
    const eastY = [27.5, 34.0, 40.5];
    const eastChain = [`B6_C_NE_${floor}`];
    for (let i = 0; i < eastY.length; i++) {
      const id = `B6_CE_${floor}_${i + 1}`;
      addNode({ id, label: `East Corridor ${i + 1} (Fl.${floor})`, floor, x: 82.0, y: eastY[i], type: 'CORRIDOR' });
      eastChain.push(id);
    }
    eastChain.push(`B6_C_SE_${floor}`);
    for (let i = 0; i < eastChain.length - 1; i++) {
      addEdge(`B6_EE_${floor}_${i}`, eastChain[i], eastChain[i + 1], 2.5);
    }

    // 4 Stair Landing Nodes branching cleanly off the stair access junctions
    addNode({ id: `STAIR_NW_${floor}`, label: `Stairwell NW Landing (Fl.${floor})`, floor, x: 26.8, y: 12.2, type: 'STAIR', stairwellId: 'stair_nw' });
    addNode({ id: `STAIR_NE_${floor}`, label: `Stairwell NE Landing (Fl.${floor})`, floor, x: 71.2, y: 12.2, type: 'STAIR', stairwellId: 'stair_ne' });
    addNode({ id: `STAIR_SW_${floor}`, label: `Stairwell SW Landing (Fl.${floor})`, floor, x: 26.8, y: 55.8, type: 'STAIR', stairwellId: 'stair_sw' });
    addNode({ id: `STAIR_SE_${floor}`, label: `Stairwell SE Landing (Fl.${floor})`, floor, x: 71.2, y: 55.8, type: 'STAIR', stairwellId: 'stair_se' });

    addEdge(`B6_CONN_STAIR_NW_${floor}`, `B6_J_NW_${floor}`, `STAIR_NW_${floor}`, 2.0);
    addEdge(`B6_CONN_STAIR_NE_${floor}`, `B6_J_NE_${floor}`, `STAIR_NE_${floor}`, 2.0);
    addEdge(`B6_CONN_STAIR_SW_${floor}`, `B6_J_SW_${floor}`, `STAIR_SW_${floor}`, 2.0);
    addEdge(`B6_CONN_STAIR_SE_${floor}`, `B6_J_SE_${floor}`, `STAIR_SE_${floor}`, 2.0);
  }

  // ========================================================
  // 2. CONNECT STAIR FLIGHTS BETWEEN FLOORS (3 -> 2 -> 1)
  // ========================================================
  const stairwells = ['stair_nw', 'stair_ne', 'stair_sw', 'stair_se'] as const;
  for (const st of stairwells) {
    const code = st.replace('stair_', '').toUpperCase();
    addEdge(`B6_FLIGHT_${st}_3_2`, `STAIR_${code}_3`, `STAIR_${code}_2`, 1.8, true, st, 8.5);
    addEdge(`B6_FLIGHT_${st}_2_1`, `STAIR_${code}_2`, `STAIR_${code}_1`, 1.8, true, st, 8.5);
  }

  // ========================================================
  // 3. CLASSROOM NODES & DOOR CONNECTIONS
  // ========================================================
  const addClassroom = (
    id: string,
    label: string,
    floor: number,
    x: number,
    y: number,
    zoneId: string,
    corridorNodeId: string,
    occupants = 25
  ) => {
    addNode({
      id,
      label,
      floor,
      x,
      y,
      type: 'ROOM',
      initialOccupants: occupants,
      zoneId,
    });
    addEdge(`EDOOR_${id}`, id, corridorNodeId, 1.8);
  };

  // ----- NORTH WING -----
  // Outer Row (Floor 3, y = 8.5): 631-633 (Green), 634-636 (Blue)
  addClassroom('R_631', 'Room 631 · Exam 13', 3, 20.0, 8.5, 'ZONE_GREEN', 'B6_CN_3_1');
  addClassroom('R_632', 'Room 632 · Exam 14', 3, 34.0, 8.5, 'ZONE_GREEN', 'B6_CN_3_2');
  addClassroom('R_633', 'Room 633 · Exam 15', 3, 41.5, 8.5, 'ZONE_GREEN', 'B6_CN_3_3');
  addClassroom('R_634', 'Room 634 · Exam 4', 3, 49.0, 8.5, 'ZONE_BLUE', 'B6_CN_3_4');
  addClassroom('R_635', 'Room 635 · Exam 5', 3, 56.5, 8.5, 'ZONE_BLUE', 'B6_CN_3_5');
  addClassroom('R_636', 'Room 636 · Exam 6', 3, 64.0, 8.5, 'ZONE_BLUE', 'B6_CN_3_6');

  // Inner Row (Floor 2, y = 19.5): 621-623 (Green), 624-626 (Blue)
  addClassroom('R_621', 'Room 621 · Exam 1', 2, 20.0, 19.5, 'ZONE_GREEN', 'B6_CN_2_1');
  addClassroom('R_622', 'Room 622 · Exam 2', 2, 34.0, 19.5, 'ZONE_GREEN', 'B6_CN_2_2');
  addClassroom('R_623', 'Room 623 · Exam 3', 2, 41.5, 19.5, 'ZONE_GREEN', 'B6_CN_2_3');
  addClassroom('R_624', 'Room 624 · Exam 4', 2, 49.0, 19.5, 'ZONE_BLUE', 'B6_CN_2_4');
  addClassroom('R_625', 'Room 625 · Exam 5', 2, 56.5, 19.5, 'ZONE_BLUE', 'B6_CN_2_5');
  addClassroom('R_626', 'Room 626 · Exam 6', 2, 64.0, 19.5, 'ZONE_BLUE', 'B6_CN_2_6');

  // ----- WEST WING -----
  // Outer Column (Floor 3, x = 18.5): 6318 (Green), 6317 & 6316 (Pink)
  addClassroom('R_6318', 'Room 6318', 3, 18.5, 27.5, 'ZONE_GREEN', 'B6_CW_3_1');
  addClassroom('R_6317', 'Room 6317 · Lounge', 3, 18.5, 34.0, 'ZONE_PINK', 'B6_CW_3_2');
  addClassroom('R_6316', 'Room 6316', 3, 18.5, 40.5, 'ZONE_PINK', 'B6_CW_3_3');

  // Inner Column (Floor 2, x = 27.5): 6217 (Green), 6216 & 6215 (Pink)
  addClassroom('R_6217', 'Room 6217 · Exam 12', 2, 27.5, 27.5, 'ZONE_GREEN', 'B6_CW_2_1');
  addClassroom('R_6216', 'Room 6216 · Exam 11', 2, 27.5, 34.0, 'ZONE_PINK', 'B6_CW_2_2');
  addClassroom('R_6215', 'Room 6215 · Exam 10', 2, 27.5, 40.5, 'ZONE_PINK', 'B6_CW_2_3');

  // ----- EAST WING -----
  // Inner Column (Floor 2, x = 77.5): 627-629 (Orange)
  addClassroom('R_627', 'Room 627 · Exam 7', 2, 77.5, 27.5, 'ZONE_ORANGE', 'B6_CE_2_1');
  addClassroom('R_628', 'Room 628 · Exam 8', 2, 77.5, 34.0, 'ZONE_ORANGE', 'B6_CE_2_2');
  addClassroom('R_629', 'Room 629 · Exam 9', 2, 77.5, 40.5, 'ZONE_ORANGE', 'B6_CE_2_3');

  // Outer Column (Floor 3, x = 86.5): 637-639 (Orange)
  addClassroom('R_637', 'Room 637', 3, 86.5, 27.5, 'ZONE_ORANGE', 'B6_CE_3_1');
  addClassroom('R_638', 'Room 638', 3, 86.5, 34.0, 'ZONE_ORANGE', 'B6_CE_3_2');
  addClassroom('R_639', 'Room 639', 3, 86.5, 40.5, 'ZONE_ORANGE', 'B6_CE_3_3');

  // ----- SOUTH WING -----
  // Inner Row (Floor 2, y = 48.5): 6214-6210 (Orange)
  addClassroom('R_6214', 'Room 6214 · Sci Lab', 2, 20.0, 48.5, 'ZONE_ORANGE', 'B6_CS_2_1');
  addClassroom('R_6213', 'Room 6213 · Study', 2, 34.0, 48.5, 'ZONE_ORANGE', 'B6_CS_2_2');
  addClassroom('R_6212', 'Room 6212 · Bio Lab', 2, 41.5, 48.5, 'ZONE_ORANGE', 'B6_CS_2_3');
  addClassroom('R_6211', 'Room 6211 · Physics', 2, 49.0, 48.5, 'ZONE_ORANGE', 'B6_CS_2_4');
  addClassroom('R_6210', 'Room 6210 · Chem Lab', 2, 56.5, 48.5, 'ZONE_ORANGE', 'B6_CS_2_5');

  // Outer Row (Floor 3, y = 59.5): 6315-6312 (Pink), 6311-6310 (Orange)
  addClassroom('R_6315', 'Room 6315', 3, 20.0, 59.5, 'ZONE_PINK', 'B6_CS_3_1');
  addClassroom('R_6314', 'Room 6314', 3, 34.0, 59.5, 'ZONE_PINK', 'B6_CS_3_2');
  addClassroom('R_6313', 'Room 6313', 3, 41.5, 59.5, 'ZONE_PINK', 'B6_CS_3_3');
  addClassroom('R_6312', 'Room 6312', 3, 49.0, 59.5, 'ZONE_PINK', 'B6_CS_3_4');
  addClassroom('R_6311', 'Room 6311 · Physics', 3, 56.5, 59.5, 'ZONE_ORANGE', 'B6_CS_3_5');
  addClassroom('R_6310', 'Room 6310 · Faculty', 3, 64.0, 59.5, 'ZONE_ORANGE', 'B6_CS_3_6');

  // ========================================================
  // 4. FLOOR 1 GROUND EXITS (4 DISCHARGE POINTS)
  // ========================================================
  addNode({ id: 'EXIT_1', label: 'Exit 1 (West Courtyard)', floor: 1, x: 13.0, y: 54.0, type: 'EXIT' });
  addNode({ id: 'EXIT_2', label: 'Exit 2 (West Courtyard)', floor: 1, x: 13.0, y: 14.0, type: 'EXIT' });
  addNode({ id: 'EXIT_3', label: 'Exit 3 (Sports Field)', floor: 1, x: 92.5, y: 14.0, type: 'EXIT' });
  addNode({ id: 'EXIT_4', label: 'Exit 4 (Sports Field)', floor: 1, x: 92.5, y: 54.0, type: 'EXIT' });

  // Ground-floor discharge paths connecting Floor 1 corridors/stairs to the 4 exits
  addEdge('B6_DISCHARGE_EX1', 'STAIR_SW_1', 'EXIT_1', 3.0);
  addEdge('B6_DISCHARGE_EX2', 'STAIR_NW_1', 'EXIT_2', 3.0);
  addEdge('B6_DISCHARGE_EX3', 'STAIR_NE_1', 'EXIT_3', 3.0);
  addEdge('B6_DISCHARGE_EX4', 'STAIR_SE_1', 'EXIT_4', 3.0);

  return {
    metadata: BUILDING6_METADATA,
    nodes,
    edges,
  };
}

export const building6Model: BuildingData = createBuilding6Model();
