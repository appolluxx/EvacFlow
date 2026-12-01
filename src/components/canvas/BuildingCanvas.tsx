import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { BuildingData, GraphNode } from '../../types/graph';
import { AgentSnapshot } from '../../types/agent';
import { ScenarioType } from '../../types/scenario';
import { SegmentManager } from '../../engine/congestion/SegmentManager';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

interface BuildingCanvasProps {
  building: BuildingData;
  selectedFloor: number; // 0 = All Floors Overview, 1, 2, 3...
  scenario: ScenarioType;
  showHeatmap: boolean;
  snapshots: AgentSnapshot[];
  segmentManager?: SegmentManager;
}

const ZONE_PALETTE: Record<
  string,
  { fill: string; stroke: string; text: string; route: string; label: string }
> = {
  ZONE_GREEN: {
    fill: '#dcfce7',
    stroke: '#16a34a',
    text: '#14532d',
    route: 'rgba(22, 163, 74, 0.55)',
    label: 'Zone Green -> Exit 2',
  },
  ZONE_BLUE: {
    fill: '#dbeafe',
    stroke: '#2563eb',
    text: '#1e3a8a',
    route: 'rgba(37, 99, 235, 0.55)',
    label: 'Zone Blue -> Exit 3',
  },
  ZONE_PINK: {
    fill: '#fce7f3',
    stroke: '#db2777',
    text: '#831843',
    route: 'rgba(219, 39, 119, 0.55)',
    label: 'Zone Pink -> Exit 1',
  },
  ZONE_ORANGE: {
    fill: '#ffedd5',
    stroke: '#ea580c',
    text: '#7c2d12',
    route: 'rgba(234, 88, 12, 0.55)',
    label: 'Zone Orange -> Exit 4',
  },
  ZONE_WEST: {
    fill: '#e0e7ff',
    stroke: '#4f46e5',
    text: '#312e81',
    route: 'rgba(79, 70, 229, 0.5)',
    label: 'West Zone -> Left Stair',
  },
  ZONE_EAST: {
    fill: '#ccfbf1',
    stroke: '#0d9488',
    text: '#134e4a',
    route: 'rgba(13, 148, 136, 0.5)',
    label: 'East Zone -> Right Stair',
  },
};

function drawVectorStairSymbol(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  label: string,
  labelPlacement: 'above' | 'below' = 'above'
) {
  ctx.save();
  ctx.fillStyle = '#ecfdf5';
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = 0.22;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 0.35);
  ctx.fill();
  ctx.stroke();

  // Draw crisp horizontal stair treads
  const stepCount = 5;
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 0.14;
  for (let i = 1; i <= stepCount; i++) {
    const sy = cy - h / 2 + (h * i) / (stepCount + 1);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, sy);
    ctx.lineTo(cx + w * 0.34, sy);
    ctx.stroke();
  }

  // Label placed cleanly outside corridor route lines
  ctx.fillStyle = '#065f46';
  ctx.font = 'bold 0.92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (labelPlacement === 'below') {
    ctx.textBaseline = 'top';
    ctx.fillText(label, cx, cy + h / 2 + 1.65);
  } else {
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, cx, cy - h / 2 - 1.65);
  }
  ctx.restore();
}

function drawVectorArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  headLen: number,
  color: string
) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - headLen * Math.cos(angle - Math.PI / 6),
    toY - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    toX - headLen * Math.cos(angle + Math.PI / 6),
    toY - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
}

function getHeatmapColor(densityPpm2: number): string | null {
  if (densityPpm2 <= 0.05) return null;
  if (densityPpm2 >= 3.0) return 'rgba(220, 38, 38, 0.85)';
  if (densityPpm2 >= 2.0) return 'rgba(234, 88, 12, 0.78)';
  if (densityPpm2 >= 1.0) return 'rgba(217, 119, 6, 0.65)';
  return 'rgba(22, 163, 74, 0.42)';
}

export const BuildingCanvas: React.FC<BuildingCanvasProps> = ({
  building,
  selectedFloor,
  scenario,
  showHeatmap,
  snapshots,
  segmentManager,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scale, setScale] = useState(8.0);
  const [offset, setOffset] = useState({ x: 40, y: 20 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const isBuilding6 = building.metadata.id === 'building-6-courtyard-model';
  const floors = useMemo(
    () => [...(building.metadata.floors || [1, 2, 3])].sort((a, b) => b - a),
    [building.metadata.floors]
  );

  // Compute model bounds for clean auto-fit
  const modelBounds = useMemo(() => {
    if (isBuilding6) {
      return { minX: 0, maxX: 108, minY: 4, maxY: 64 };
    }
    const xs = building.nodes.map((n) => n.x);
    const ys = building.nodes.map((n) => n.y);
    const minX = (xs.length ? Math.min(...xs) : 0) - 8;
    const maxX = (xs.length ? Math.max(...xs) : 90) + 8;
    const minY = (ys.length ? Math.min(...ys) : 0) - 6;
    const maxY = (ys.length ? Math.max(...ys) : 20) + 6;
    if (selectedFloor === 0) {
      const floorBandHeight = Math.max(18, maxY - minY + 4);
      return {
        minX,
        maxX,
        minY: 0,
        maxY: floorBandHeight * floors.length + 4,
      };
    }
    return { minX, maxX, minY, maxY };
  }, [building.nodes, isBuilding6, selectedFloor, floors.length]);

  const autoFitView = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const spanW = Math.max(10, modelBounds.maxX - modelBounds.minX);
    const spanH = Math.max(10, modelBounds.maxY - modelBounds.minY);
    const padX = 24;
    const padY = 34;

    const sX = (rect.width - padX * 2) / spanW;
    const sY = (rect.height - padY * 2) / spanH;
    const s = Math.min(sX, sY);

    setScale(s);
    setOffset({
      x: (rect.width - spanW * s) / 2 - modelBounds.minX * s,
      y: (rect.height - spanH * s) / 2 - modelBounds.minY * s + 6,
    });
  }, [modelBounds]);

  useEffect(() => {
    autoFitView();
  }, [autoFitView]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') {
      const handleResize = () => autoFitView();
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }
    const ro = new ResizeObserver(() => autoFitView());
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [autoFitView]);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.88;
    setScale((prev) => Math.max(2.0, Math.min(45.0, prev * zoomFactor)));
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  // Compute live waiting count per room to show remaining occupants dynamically
  const waitingCountsByRoom = useMemo(() => {
    const counts = new Map<string, number>();
    for (const node of building.nodes) {
      if (node.type === 'ROOM') counts.set(node.id, 0);
    }
    const rooms = building.nodes.filter((n) => n.type === 'ROOM');
    for (const snap of snapshots) {
      if (snap.state !== 'WAITING' && snap.state !== 'UNASSIGNED') continue;
      let bestRoom: GraphNode | null = null;
      let bestDist = Infinity;
      for (const r of rooms) {
        if (r.floor !== snap.floor) continue;
        const d = Math.hypot(snap.x - r.x, snap.y - r.y);
        if (d < bestDist && d < 3.5) {
          bestDist = d;
          bestRoom = r;
        }
      }
      if (bestRoom) {
        counts.set(bestRoom.id, (counts.get(bestRoom.id) ?? 0) + 1);
      }
    }
    return counts;
  }, [building.nodes, snapshots]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    // Architectural drafting paper surface
    ctx.fillStyle = '#fafaf9';
    ctx.fillRect(0, 0, rect.width, rect.height);

    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);

    const nodeMap = new Map(building.nodes.map((n) => [n.id, n]));

    // =========================================================================
    // RENDER MODE A: COURTYARD 4-ZONE SCHOOL MODEL (BUILDING 6)
    // =========================================================================
    if (isBuilding6) {
      // 1. Subtle architectural meter grid (5m spacing)
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 0.08;
      for (let gx = 0; gx <= 110; gx += 5) {
        ctx.beginPath();
        ctx.moveTo(gx, 2);
        ctx.lineTo(gx, 66);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 66; gy += 5) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(110, gy);
        ctx.stroke();
      }

      // 2. Assembly Area A (Left: West Courtyard for Exits 1 & 2)
      ctx.fillStyle = '#fef2f2';
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 0.25;
      ctx.setLineDash([0.6, 0.4]);
      ctx.beginPath();
      ctx.roundRect(1.0, 21.5, 10.0, 23.0, 1.0);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Muster point vector symbol
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(6.0, 28.8, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      ctx.arc(6.0, 28.8, 0.72, 0, Math.PI * 2);
      ctx.stroke();
      [
        [6.0, 27.0, 6.0, 27.85],
        [6.0, 30.6, 6.0, 29.75],
        [4.2, 28.8, 5.05, 28.8],
        [7.8, 28.8, 6.95, 28.8],
      ].forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });

      ctx.fillStyle = '#991b1b';
      ctx.font = 'bold 1.3px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ASSEMBLY A', 6.0, 33.2);
      ctx.font = '600 1.05px system-ui, sans-serif';
      ctx.fillStyle = '#7f1d1d';
      ctx.fillText('West Courtyard', 6.0, 35.1);
      ctx.font = '1.0px system-ui, sans-serif';
      ctx.fillStyle = '#b91c1c';
      ctx.fillText('Exits 1 & 2', 6.0, 37.0);

      // 3. Assembly Area B (Right: Sports Field for Exits 3 & 4)
      const fx = 95.5;
      const fy = 20.5;
      const fw = 11.5;
      const fh = 19.5;
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#166534';
      ctx.lineWidth = 0.25;
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 0.8);
      ctx.fill();
      ctx.stroke();

      // White pitch markings
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 0.2;
      ctx.strokeRect(fx + 0.9, fy + 1.0, fw - 1.8, fh - 2.0);
      ctx.beginPath();
      ctx.moveTo(fx + 0.9, fy + fh / 2);
      ctx.lineTo(fx + fw - 0.9, fy + fh / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx + fw / 2, fy + fh / 2, 1.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(fx + 3.2, fy + 1.0, fw - 6.4, 2.0);
      ctx.strokeRect(fx + 3.2, fy + fh - 3.0, fw - 6.4, 2.0);

      ctx.fillStyle = '#14532d';
      ctx.font = 'bold 1.3px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ASSEMBLY B', fx + fw / 2, fy + fh + 2.2);
      ctx.font = '600 1.05px system-ui, sans-serif';
      ctx.fillText('Sports Field', fx + fw / 2, fy + fh + 4.0);
      ctx.font = '1.0px system-ui, sans-serif';
      ctx.fillStyle = '#166534';
      ctx.fillText('Exits 3 & 4', fx + fw / 2, fy + fh + 5.8);

      // 4. Main Building Footprint & Corridor Ring
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      ctx.roundRect(15.2, 5.2, 75.0, 57.6, 0.6);
      ctx.fill();
      ctx.stroke();

      // Recessed Corridor Ring Floors
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(15.5, 12.6, 68.0, 2.8);
      ctx.fillRect(15.5, 52.6, 68.0, 2.8);
      ctx.fillRect(21.6, 12.6, 2.8, 42.8);
      ctx.fillRect(80.6, 12.6, 2.8, 42.8);

      // 5. Central Courtyard Hall & Library
      const hallX = 32.0;
      const hallY = 24.5;
      const hallW = 41.0;
      const hallH = 19.0;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 0.25;
      ctx.fillRect(hallX, hallY, hallW, hallH);
      ctx.strokeRect(hallX, hallY, hallW, hallH);

      ctx.beginPath();
      ctx.moveTo(hallX + 31.0, hallY);
      ctx.lineTo(hallX + 31.0, hallY + hallH);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 1.55px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AUDITORIUM', hallX + 15.5, hallY + hallH / 2 - 1.1);
      ctx.font = '500 1.1px system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText('(Floor 3 Central Hall)', hallX + 15.5, hallY + hallH / 2 + 1.1);

      ctx.save();
      ctx.translate(hallX + 36.0, hallY + hallH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.font = 'bold 1.25px system-ui, sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText('LIBRARY', 0, -0.9);
      ctx.font = '500 0.95px system-ui, sans-serif';
      ctx.fillStyle = '#64748b';
      ctx.fillText('(Floor 2)', 0, 0.9);
      ctx.restore();

      // 6. Restroom Blocks (NE & SE)
      const drawUtilityRoom = (x: number, y: number, w: number, h: number, title: string) => {
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 0.2;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#64748b';
        ctx.font = '600 1.05px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, x + w / 2, y + h / 2);
      };
      drawUtilityRoom(75.5, 6.2, 13.5, 4.6, "Women's WC (Fl.3)");
      drawUtilityRoom(75.5, 17.2, 13.5, 4.6, "Women's WC (Fl.2)");
      drawUtilityRoom(75.5, 46.2, 13.5, 4.6, "Men's WC (Fl.2)");
      drawUtilityRoom(75.5, 57.2, 13.5, 4.6, "Men's WC (Fl.3)");

      // 7. Zone Routing Flow Lines
      ctx.save();
      ctx.lineWidth = scenario === 'ZONING' ? 0.55 : 0.35;
      ctx.setLineDash(scenario === 'ZONING' ? [] : [0.7, 0.5]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.strokeStyle = ZONE_PALETTE.ZONE_GREEN.route;
      ctx.beginPath();
      ctx.moveTo(41.5, 13.5);
      ctx.lineTo(13.8, 13.5);
      ctx.stroke();

      ctx.strokeStyle = ZONE_PALETTE.ZONE_BLUE.route;
      ctx.beginPath();
      ctx.moveTo(49.0, 14.5);
      ctx.lineTo(91.5, 14.5);
      ctx.stroke();

      ctx.strokeStyle = ZONE_PALETTE.ZONE_PINK.route;
      ctx.beginPath();
      ctx.moveTo(22.5, 34.0);
      ctx.lineTo(22.5, 53.5);
      ctx.moveTo(49.0, 53.5);
      ctx.lineTo(13.8, 53.5);
      ctx.stroke();

      ctx.strokeStyle = ZONE_PALETTE.ZONE_ORANGE.route;
      ctx.beginPath();
      ctx.moveTo(82.5, 27.5);
      ctx.lineTo(82.5, 54.5);
      ctx.moveTo(20.0, 54.5);
      ctx.lineTo(91.5, 54.5);
      ctx.stroke();
      ctx.restore();

      // 8. Segment Density Heatmap Overlay
      if (showHeatmap && segmentManager) {
        for (const edge of building.edges) {
          if (edge.isStair) continue;
          const u = nodeMap.get(edge.from);
          const v = nodeMap.get(edge.to);
          if (!u || !v) continue;
          if (selectedFloor !== 0 && u.floor !== selectedFloor && v.floor !== selectedFloor) {
            continue;
          }

          const segments = segmentManager.getSegments(edge.id);
          const dx = v.x - u.x;
          const dy = v.y - u.y;
          const len = Math.hypot(dx, dy);
          if (len <= 0) continue;

          for (const seg of segments) {
            const color = getHeatmapColor(seg.densityPpm2);
            if (!color) continue;
            const t0 = seg.startM / edge.lengthM;
            const t1 = seg.endM / edge.lengthM;
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(1.8, edge.widthM * 0.85);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(u.x + t0 * dx, u.y + t0 * dy);
            ctx.lineTo(u.x + t1 * dx, u.y + t1 * dy);
            ctx.stroke();
          }
        }
      }

      // 9. Classrooms (Architectural Tiles)
      for (const node of building.nodes) {
        if (node.type !== 'ROOM') continue;

        const isActiveFloor = selectedFloor === 0 || node.floor === selectedFloor;
        const theme = ZONE_PALETTE[node.zoneId ?? ''] ?? {
          fill: '#f1f5f9',
          stroke: '#64748b',
          text: '#1e293b',
        };

        const isVerticalWing =
          (node.x < 31 && node.y > 23 && node.y < 45) ||
          (node.x > 74 && node.y > 23 && node.y < 45);
        const rw = isVerticalWing ? 5.0 : 6.8;
        const rh = isVerticalWing ? 5.8 : 4.6;

        ctx.save();
        if (!isActiveFloor) ctx.globalAlpha = 0.25;

        ctx.fillStyle = theme.fill;
        ctx.strokeStyle = theme.stroke;
        ctx.lineWidth = 0.22;
        ctx.beginPath();
        ctx.roundRect(node.x - rw / 2, node.y - rh / 2, rw, rh, 0.35);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }

      // 10. Stairwell Shafts (4 corners)
      const stairsMeta = [
        { x: 26.8, y: 14.0, label: 'NW Stair', place: 'above' as const },
        { x: 71.2, y: 14.0, label: 'NE Stair', place: 'above' as const },
        { x: 26.8, y: 54.0, label: 'SW Stair', place: 'below' as const },
        { x: 71.2, y: 54.0, label: 'SE Stair', place: 'below' as const },
      ];
      for (const st of stairsMeta) {
        drawVectorStairSymbol(ctx, st.x, st.y, 3.4, 2.4, st.label, st.place);
      }

      // 11. Ground Exits (Exits 1-4)
      const exitConfigs = [
        { id: 'EXIT_2', label: 'EXIT 2', color: '#16a34a', fromX: 16.0, toX: 11.4, y: 14.0, align: 'left' as const },
        { id: 'EXIT_1', label: 'EXIT 1', color: '#db2777', fromX: 16.0, toX: 11.4, y: 54.0, align: 'left' as const },
        { id: 'EXIT_3', label: 'EXIT 3', color: '#2563eb', fromX: 89.8, toX: 94.8, y: 14.0, align: 'right' as const },
        { id: 'EXIT_4', label: 'EXIT 4', color: '#ea580c', fromX: 89.8, toX: 94.8, y: 54.0, align: 'right' as const },
      ];

      for (const ex of exitConfigs) {
        ctx.strokeStyle = ex.color;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(ex.fromX, ex.y);
        ctx.lineTo(ex.toX, ex.y);
        ctx.stroke();
        drawVectorArrowHead(ctx, ex.fromX, ex.y, ex.toX, ex.y, 1.4, ex.color);

        const bx = ex.align === 'left' ? 5.8 : 100.2;
        ctx.fillStyle = ex.color;
        ctx.beginPath();
        ctx.roundRect(bx - 3.6, ex.y - 1.45, 7.2, 2.9, 0.5);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 1.2px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ex.label, bx, ex.y);
      }
    } else {
      // =========================================================================
      // RENDER MODE B: STANDARD 3-STORY SCHOOL MODEL & CUSTOM JSON BUILDINGS
      // =========================================================================
      const ys = building.nodes.map((n) => n.y);
      const minY = ys.length ? Math.min(...ys) : 0;
      const maxY = ys.length ? Math.max(...ys) : 20;
      const bandHeight = Math.max(18, maxY - minY + 6);

      const getRenderPos = (node: GraphNode) => {
        if (selectedFloor !== 0) {
          return { x: node.x, y: node.y };
        }
        const bandIndex = floors.indexOf(node.floor);
        const yOffset = (bandIndex >= 0 ? bandIndex : 0) * bandHeight + 4 - minY;
        return { x: node.x, y: node.y + yOffset };
      };

      if (selectedFloor === 0) {
        const xs = building.nodes.map((n) => n.x);
        const minX = (xs.length ? Math.min(...xs) : 0) - 5;
        const maxX = (xs.length ? Math.max(...xs) : 90) + 5;

        floors.forEach((f, idx) => {
          const topY = idx * bandHeight + 1.5;
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 0.25;
          ctx.beginPath();
          ctx.roundRect(minX, topY, maxX - minX, bandHeight - 2.5, 0.8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#475569';
          ctx.font = 'bold 1.5px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(`FLOOR ${f}`, minX + 1.5, topY + 1.0);
        });
      }

      for (const edge of building.edges) {
        const u = nodeMap.get(edge.from);
        const v = nodeMap.get(edge.to);
        if (!u || !v) continue;

        if (selectedFloor !== 0 && u.floor !== selectedFloor && v.floor !== selectedFloor) {
          continue;
        }

        const p1 = getRenderPos(u);
        const p2 = getRenderPos(v);

        ctx.save();
        if (edge.isStair) {
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = Math.max(0.7, edge.widthM * 0.5);
          ctx.setLineDash([0.8, 0.6]);
        } else {
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = edge.widthM;
          ctx.lineCap = 'round';
        }
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.restore();

        if (showHeatmap && segmentManager) {
          const segments = segmentManager.getSegments(edge.id);
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          for (const seg of segments) {
            const color = getHeatmapColor(seg.densityPpm2);
            if (!color) continue;
            const t0 = seg.startM / edge.lengthM;
            const t1 = seg.endM / edge.lengthM;
            ctx.strokeStyle = color;
            ctx.lineWidth = edge.widthM + 0.35;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p1.x + t0 * dx, p1.y + t0 * dy);
            ctx.lineTo(p1.x + t1 * dx, p1.y + t1 * dy);
            ctx.stroke();
          }
        }
      }

      for (const node of building.nodes) {
        if (selectedFloor !== 0 && node.floor !== selectedFloor) continue;
        const p = getRenderPos(node);

        if (node.type === 'ROOM') {
          const theme = ZONE_PALETTE[node.zoneId ?? ''] ?? {
            fill: '#e0e7ff',
            stroke: '#4f46e5',
            text: '#1e1b4b',
          };
          const rw = 6.4;
          const rh = 4.2;
          ctx.fillStyle = theme.fill;
          ctx.strokeStyle = theme.stroke;
          ctx.lineWidth = 0.22;
          ctx.beginPath();
          ctx.roundRect(p.x - rw / 2, p.y - rh / 2, rw, rh, 0.45);
          ctx.fill();
          ctx.stroke();
        } else if (node.type === 'STAIR') {
          drawVectorStairSymbol(ctx, p.x, p.y, 3.2, 2.4, node.stairwellId ?? 'Stair');
        } else if (node.type === 'EXIT') {
          ctx.fillStyle = '#059669';
          ctx.beginPath();
          ctx.roundRect(p.x - 3.6, p.y - 1.5, 7.2, 3.0, 0.5);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 1.0px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(node.label.replace(' Ground ', ' '), p.x, p.y);
        }
      }
    }

    // =========================================================================
    // RENDER AGENTS (SHARED ACROSS ALL BUILDING MODELS)
    // =========================================================================
    const ysB = building.nodes.map((n) => n.y);
    const minYB = ysB.length ? Math.min(...ysB) : 0;
    const maxYB = ysB.length ? Math.max(...ysB) : 20;
    const bandHeightB = Math.max(18, maxYB - minYB + 6);

    for (const agent of snapshots) {
      if (agent.state === 'EVACUATED') continue;
      if (selectedFloor !== 0 && agent.floor !== selectedFloor) continue;

      const ax = agent.x;
      let ay = agent.y;

      if (!isBuilding6 && selectedFloor === 0) {
        const bandIndex = floors.indexOf(agent.floor);
        const yOffset = (bandIndex >= 0 ? bandIndex : 0) * bandHeightB + 4 - minYB;
        ay += yOffset;
      }

      const radius = agent.state === 'QUEUED' ? 0.52 : agent.state === 'WAITING' ? 0.34 : 0.44;
      ctx.beginPath();
      ctx.arc(ax, ay, radius, 0, Math.PI * 2);

      if (agent.state === 'QUEUED') {
        ctx.fillStyle = '#dc2626';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.14;
        ctx.stroke();
      } else if (agent.state === 'MOVING') {
        ctx.fillStyle = '#2563eb';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.12;
        ctx.stroke();
      } else if (agent.state === 'WAITING') {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.45)';
        ctx.fill();
      } else {
        ctx.fillStyle = '#c026d3';
        ctx.fill();
      }
    }

    // =========================================================================
    // RENDER CRISP ROOM LABELS ABOVE WAITING OCCUPANT DOTS
    // =========================================================================
    if (isBuilding6) {
      for (const node of building.nodes) {
        if (node.type !== 'ROOM') continue;
        const isActiveFloor = selectedFloor === 0 || node.floor === selectedFloor;
        const theme = ZONE_PALETTE[node.zoneId ?? ''] ?? {
          fill: '#f1f5f9',
          stroke: '#64748b',
          text: '#1e293b',
        };
        const shortNum = node.id.replace('R_', '');
        const subParts = node.label.split('·');
        const sub = subParts.length > 1 ? subParts[1].trim() : '';
        const remaining = waitingCountsByRoom.get(node.id) ?? 0;

        ctx.save();
        if (!isActiveFloor) ctx.globalAlpha = 0.25;

        // Soft translucent label plate so text remains razor-sharp over waiting dots
        ctx.fillStyle = remaining > 0 ? 'rgba(255, 255, 255, 0.86)' : 'rgba(255, 255, 255, 0.4)';
        ctx.beginPath();
        ctx.roundRect(node.x - 2.2, node.y - 1.55, 4.4, 3.1, 0.35);
        ctx.fill();

        ctx.fillStyle = theme.text;
        ctx.font = 'bold 1.25px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(shortNum, node.x, node.y - (sub ? 0.85 : 0.35));

        if (sub) {
          ctx.font = '500 0.84px system-ui, sans-serif';
          ctx.fillText(sub, node.x, node.y + 0.35);
        }
        if (remaining > 0) {
          ctx.font = 'bold 0.8px system-ui, sans-serif';
          ctx.fillStyle = theme.stroke;
          ctx.fillText(`${remaining} left`, node.x, node.y + (sub ? 1.25 : 0.85));
        }

        ctx.restore();
      }
    } else {
      for (const node of building.nodes) {
        if (node.type !== 'ROOM') continue;
        if (selectedFloor !== 0 && node.floor !== selectedFloor) continue;
        const bandIndex = floors.indexOf(node.floor);
        const yOffset =
          selectedFloor === 0
            ? (bandIndex >= 0 ? bandIndex : 0) * bandHeightB + 4 - minYB
            : 0;
        const px = node.x;
        const py = node.y + yOffset;
        const theme = ZONE_PALETTE[node.zoneId ?? ''] ?? {
          fill: '#e0e7ff',
          stroke: '#4f46e5',
          text: '#1e1b4b',
        };
        const remaining = waitingCountsByRoom.get(node.id) ?? 0;

        ctx.fillStyle = remaining > 0 ? 'rgba(255, 255, 255, 0.86)' : 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.roundRect(px - 2.6, py - 1.4, 5.2, 2.8, 0.35);
        ctx.fill();

        ctx.fillStyle = theme.text;
        ctx.font = 'bold 1.1px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.label, px, py - 0.55);

        ctx.font = '600 0.85px system-ui, sans-serif';
        ctx.fillStyle = theme.stroke;
        ctx.fillText(`${remaining} left`, px, py + 0.65);
      }
    }

    ctx.restore();
  }, [
    building,
    selectedFloor,
    scenario,
    showHeatmap,
    snapshots,
    segmentManager,
    scale,
    offset,
    isBuilding6,
    floors,
    waitingCountsByRoom,
  ]);

  return (
    <div className="flex flex-col">
      {/* Canvas Viewport */}
      <div className="relative w-full h-[360px] sm:h-[460px] lg:h-[540px] bg-stone-50 overflow-hidden select-none">
        <canvas
          ref={canvasRef}
          aria-label="2D building evacuation simulation floor plan"
          className="w-full h-full cursor-grab active:cursor-grabbing block"
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        />

        {/* Minimal floating floor indicator (top-left) */}
        <div className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-130px)] truncate px-2.5 py-1 rounded-md bg-white/90 border border-slate-200 text-xs font-medium text-slate-700 shadow-xs">
          {selectedFloor === 0 ? 'All Floors Overview' : `Floor ${selectedFloor}`}
          <span className="hidden sm:inline"> · Drag to pan, scroll to zoom</span>
        </div>

        {/* Viewport Zoom Controls (top-right) */}
        <div className="absolute top-3 right-3 flex items-center gap-1 p-1 rounded-lg bg-white/95 border border-slate-200 shadow-xs">
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(45.0, s * 1.18))}
            className="p-1.5 rounded-md text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(2.0, s * 0.84))}
            className="p-1.5 rounded-md text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={autoFitView}
            className="p-1.5 rounded-md text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors"
            title="Fit floor plan to screen"
            aria-label="Fit floor plan to screen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Clean Docked Legend Strip below canvas */}
      <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-slate-900">Occupants:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
            Waiting to start
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            Moving
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
            Queued (waiting for space)
          </span>
        </div>

        {showHeatmap && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-900">Crowd Density (model thresholds):</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600/60 border border-emerald-700/40" />
              &lt;1.0 p/m²
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500/80" />
              1.0–2.0
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-orange-600/85" />
              2.0–3.0
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-600" />
              &ge;3.0 Critical
            </span>
          </div>
        )}
      </div>

      {/* Zone Quick Key for Courtyard 4-Zone Model */}
      {isBuilding6 && (
        <div className="border-t border-slate-200 bg-white px-4 py-2 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-x-4 gap-y-1.5 text-[11px] font-medium">
          <div className="flex items-center gap-2 text-slate-700">
            <span className="w-3 h-3 rounded-xs bg-pink-200 border border-pink-600 shrink-0" />
            <span>
              <strong className="text-pink-900">Pink · Exit 1:</strong> 6215–16, 6312–17
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <span className="w-3 h-3 rounded-xs bg-emerald-200 border border-emerald-600 shrink-0" />
            <span>
              <strong className="text-emerald-900">Green · Exit 2:</strong> 621–23, 6217, 631–33, 6318
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <span className="w-3 h-3 rounded-xs bg-blue-200 border border-blue-600 shrink-0" />
            <span>
              <strong className="text-blue-900">Blue · Exit 3:</strong> 624–26, 634–36
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <span className="w-3 h-3 rounded-xs bg-orange-200 border border-orange-600 shrink-0" />
            <span>
              <strong className="text-orange-900">Orange · Exit 4:</strong> 627–14, 637–11
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
