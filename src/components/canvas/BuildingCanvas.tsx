import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { BuildingData, GraphNode } from '../../types/graph';
import { AgentSnapshot } from '../../types/agent';
import { ScenarioType } from '../../types/scenario';
import { SegmentManager } from '../../engine/congestion/SegmentManager';
import { ZoomIn, ZoomOut, Maximize2, Crosshair, X, Sparkles } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { formatEdgeLabelByLang } from '../../i18n/translations';

interface BuildingCanvasProps {
  building: BuildingData;
  selectedFloor: number; // 0 = All Floors Overview, 1, 2, 3...
  scenario: ScenarioType;
  showHeatmap: boolean;
  snapshots: AgentSnapshot[];
  segmentManager?: SegmentManager;
  highlightedEdgeId?: string | null;
  onClearHighlight?: () => void;
  roomStairAssignments?: Record<string, string>;
  roomDelaysS?: Record<string, number>;
  activePlanLabel?: string | null;
}

const STAIR_TO_ZONE_ID: Record<string, string> = {
  stair_nw: 'ZONE_GREEN',
  stair_ne: 'ZONE_BLUE',
  stair_sw: 'ZONE_PINK',
  stair_se: 'ZONE_ORANGE',
  stair_left: 'ZONE_WEST',
  stair_right: 'ZONE_EAST',
};

const ZONE_PALETTE: Record<
  string,
  { fill: string; stroke: string; text: string; route: string; label: string }
> = {
  ZONE_GREEN: {
    fill: 'rgba(16, 185, 129, 0.14)',
    stroke: '#34d399',
    text: '#a7f3d0',
    route: 'rgba(52, 211, 153, 0.65)',
    label: 'Zone Green -> Exit 2',
  },
  ZONE_BLUE: {
    fill: 'rgba(59, 130, 246, 0.16)',
    stroke: '#60a5fa',
    text: '#bfdbfe',
    route: 'rgba(96, 165, 250, 0.65)',
    label: 'Zone Blue -> Exit 3',
  },
  ZONE_PINK: {
    fill: 'rgba(236, 72, 153, 0.15)',
    stroke: '#f472b6',
    text: '#fbcfe8',
    route: 'rgba(244, 114, 182, 0.65)',
    label: 'Zone Pink -> Exit 1',
  },
  ZONE_ORANGE: {
    fill: 'rgba(249, 115, 22, 0.15)',
    stroke: '#fb923c',
    text: '#fed7aa',
    route: 'rgba(251, 146, 60, 0.65)',
    label: 'Zone Orange -> Exit 4',
  },
  ZONE_WEST: {
    fill: 'rgba(99, 102, 241, 0.16)',
    stroke: '#818cf8',
    text: '#c7d2fe',
    route: 'rgba(129, 140, 248, 0.55)',
    label: 'West Zone -> Left Stair',
  },
  ZONE_EAST: {
    fill: 'rgba(20, 184, 166, 0.16)',
    stroke: '#2dd4bf',
    text: '#99f6e4',
    route: 'rgba(45, 212, 191, 0.55)',
    label: 'East Zone -> Right Stair',
  },
};

const DEFAULT_ROOM_THEME = {
  fill: 'rgba(148, 163, 184, 0.14)',
  stroke: '#94a3b8',
  text: '#e2e8f0',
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
  ctx.fillStyle = '#052e16';
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 0.24;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 0.35);
  ctx.fill();
  ctx.stroke();

  // Crisp horizontal stair treads
  const stepCount = 5;
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 0.15;
  for (let i = 1; i <= stepCount; i++) {
    const sy = cy - h / 2 + (h * i) / (stepCount + 1);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, sy);
    ctx.lineTo(cx + w * 0.34, sy);
    ctx.stroke();
  }

  // Label placed cleanly outside corridor route lines (drawn both with box and reinforced above dots)
  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 0.92px ui-sans-serif, system-ui, sans-serif';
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

function drawVectorStairForegroundBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  label: string,
  labelPlacement: 'above' | 'below' = 'above'
) {
  ctx.save();
  // Crisp stairwell shaft outline + upper label pill so stairs stay legible under crowding
  ctx.fillStyle = 'rgba(5, 46, 22, 0.72)';
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 0.22;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 0.35);
  ctx.fill();
  ctx.stroke();

  const stepCount = 5;
  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 0.14;
  for (let i = 1; i <= stepCount; i++) {
    const sy = cy - h / 2 + (h * i) / (stepCount + 1);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, sy);
    ctx.lineTo(cx + w * 0.34, sy);
    ctx.stroke();
  }

  ctx.font = 'bold 0.92px ui-sans-serif, system-ui, sans-serif';
  const textW = ctx.measureText(label).width;
  const pillW = Math.max(4.4, textW + 1.1);
  const pillH = 1.45;
  const ly = labelPlacement === 'below' ? cy + h / 2 + 2.25 : cy - h / 2 - 2.25;

  ctx.fillStyle = 'rgba(5, 46, 22, 0.92)';
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
  ctx.lineWidth = 0.15;
  ctx.beginPath();
  ctx.roundRect(cx - pillW / 2, ly - pillH / 2, pillW, pillH, 0.35);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#a7f3d0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, ly);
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

function drawHighlightedEdgeOverlay(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  widthM: number
) {
  ctx.save();
  const dist = Math.hypot(x2 - x1, y2 - y1);

  if (dist >= 0.8) {
    // Soft outer amber glow along corridor/stair path
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.36)';
    ctx.lineWidth = Math.max(2.6, widthM + 1.4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // High-contrast dashed centerline
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 0.55;
    ctx.setLineDash([1.1, 0.65]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Endpoint beacon rings (essential for vertical stairwell shafts where x1=x2, y1=y2)
  const endpoints = dist < 0.8 ? [[x1, y1]] : [[x1, y1], [x2, y2]];
  for (const [ex, ey] of endpoints) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.arc(ex, ey, dist < 0.8 ? 2.4 : 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function getHeatmapColor(densityPpm2: number): string | null {
  if (densityPpm2 <= 0.05) return null;
  if (densityPpm2 >= 3.0) return 'rgba(239, 68, 68, 0.9)';
  if (densityPpm2 >= 2.0) return 'rgba(249, 115, 22, 0.82)';
  if (densityPpm2 >= 1.0) return 'rgba(245, 158, 11, 0.72)';
  return 'rgba(16, 185, 129, 0.52)';
}

export const BuildingCanvas: React.FC<BuildingCanvasProps> = ({
  building,
  selectedFloor,
  scenario,
  showHeatmap,
  snapshots,
  segmentManager,
  highlightedEdgeId = null,
  onClearHighlight,
  roomStairAssignments,
  roomDelaysS,
  activePlanLabel = null,
}) => {
  const { t, lang } = useI18n();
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

  const highlightedEdge = useMemo(() => {
    if (!highlightedEdgeId) return null;
    return building.edges.find((e) => e.id === highlightedEdgeId) ?? null;
  }, [building.edges, highlightedEdgeId]);

  const highlightedEdgeLabel = useMemo(() => {
    if (!highlightedEdge) return null;
    const nodeMap = new Map(building.nodes.map((n) => [n.id, n]));
    const u = nodeMap.get(highlightedEdge.from);
    const v = nodeMap.get(highlightedEdge.to);
    if (!u || !v) return highlightedEdge.id;
    return formatEdgeLabelByLang(`${u.label} -> ${v.label}`, lang);
  }, [highlightedEdge, building.nodes, lang]);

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

    // Recessed obsidian CAD drafting surface (#0b0f19)
    ctx.fillStyle = '#0b0f19';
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
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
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
      ctx.fillStyle = 'rgba(239, 68, 68, 0.1)';
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.lineWidth = 0.25;
      ctx.setLineDash([0.6, 0.4]);
      ctx.beginPath();
      ctx.roundRect(1.0, 21.5, 10.0, 23.0, 1.0);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Muster point vector symbol
      ctx.fillStyle = '#ef4444';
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

      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 1.3px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ASSEMBLY A', 6.0, 33.2);
      ctx.font = '600 1.05px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('West Courtyard', 6.0, 35.1);
      ctx.font = '1.0px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#f87171';
      ctx.fillText('Exits 1 & 2', 6.0, 37.0);

      // 3. Assembly Area B (Right: Sports Field for Exits 3 & 4)
      const fx = 95.5;
      const fy = 20.5;
      const fw = 11.5;
      const fh = 19.5;
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 0.25;
      ctx.beginPath();
      ctx.roundRect(fx, fy, fw, fh, 0.8);
      ctx.fill();
      ctx.stroke();

      // White pitch markings
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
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

      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 1.3px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ASSEMBLY B', fx + fw / 2, fy + fh + 2.2);
      ctx.font = '600 1.05px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText('Sports Field', fx + fw / 2, fy + fh + 4.0);
      ctx.font = '1.0px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#34d399';
      ctx.fillText('Exits 3 & 4', fx + fw / 2, fy + fh + 5.8);

      // 4. Main Building Footprint & Corridor Ring
      ctx.fillStyle = '#131a2a';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 0.35;
      ctx.beginPath();
      ctx.roundRect(15.2, 5.2, 75.0, 57.6, 0.6);
      ctx.fill();
      ctx.stroke();

      // Elevated Corridor Ring Floors (#1c253b)
      ctx.fillStyle = '#1c253b';
      ctx.fillRect(15.5, 12.6, 68.0, 2.8);
      ctx.fillRect(15.5, 52.6, 68.0, 2.8);
      ctx.fillRect(21.6, 12.6, 2.8, 42.8);
      ctx.fillRect(80.6, 12.6, 2.8, 42.8);

      // 5. Central Courtyard Hall & Library
      const hallX = 32.0;
      const hallY = 24.5;
      const hallW = 41.0;
      const hallH = 19.0;
      ctx.fillStyle = '#0f1626';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 0.25;
      ctx.fillRect(hallX, hallY, hallW, hallH);
      ctx.strokeRect(hallX, hallY, hallW, hallH);

      ctx.beginPath();
      ctx.moveTo(hallX + 31.0, hallY);
      ctx.lineTo(hallX + 31.0, hallY + hallH);
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 1.55px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AUDITORIUM', hallX + 15.5, hallY + hallH / 2 - 1.1);
      ctx.font = '500 1.1px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('(Floor 3 Central Hall)', hallX + 15.5, hallY + hallH / 2 + 1.1);

      ctx.save();
      ctx.translate(hallX + 36.0, hallY + hallH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.font = 'bold 1.25px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('LIBRARY', 0, -0.9);
      ctx.font = '500 0.95px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('(Floor 2)', 0, 0.9);
      ctx.restore();

      // 6. Restroom Blocks (NE & SE)
      const drawUtilityRoom = (
        x: number,
        y: number,
        w: number,
        h: number,
        title: string,
        roomFloor: number
      ) => {
        ctx.save();
        if (selectedFloor !== 0 && selectedFloor !== roomFloor) {
          ctx.globalAlpha = 0.25;
        }
        ctx.fillStyle = '#162033';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 0.2;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 1.05px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, x + w / 2, y + h / 2);
        ctx.restore();
      };
      drawUtilityRoom(75.5, 6.2, 13.5, 4.6, "Women's WC (Fl.3)", 3);
      drawUtilityRoom(75.5, 17.2, 13.5, 4.6, "Women's WC (Fl.2)", 2);
      drawUtilityRoom(75.5, 46.2, 13.5, 4.6, "Men's WC (Fl.2)", 2);
      drawUtilityRoom(75.5, 57.2, 13.5, 4.6, "Men's WC (Fl.3)", 3);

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

      // Highlighted Bottleneck Overlay (Signature interaction from analytics table)
      if (highlightedEdge) {
        const u = nodeMap.get(highlightedEdge.from);
        const v = nodeMap.get(highlightedEdge.to);
        if (u && v && (selectedFloor === 0 || u.floor === selectedFloor || v.floor === selectedFloor)) {
          drawHighlightedEdgeOverlay(ctx, u.x, u.y, v.x, v.y, highlightedEdge.widthM);
        }
      }

      // 9. Classrooms (Architectural Tiles)
      for (const node of building.nodes) {
        if (node.type !== 'ROOM') continue;

        const isActiveFloor = selectedFloor === 0 || node.floor === selectedFloor;
        const assignedStair = roomStairAssignments?.[node.id];
        const effectiveZoneId =
          (assignedStair ? STAIR_TO_ZONE_ID[assignedStair] : undefined) ?? node.zoneId ?? '';
        const theme = ZONE_PALETTE[effectiveZoneId] ?? DEFAULT_ROOM_THEME;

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
        { id: 'EXIT_2', label: 'EXIT 2', color: '#10b981', fromX: 16.0, toX: 11.4, y: 14.0, align: 'left' as const },
        { id: 'EXIT_1', label: 'EXIT 1', color: '#ec4899', fromX: 16.0, toX: 11.4, y: 54.0, align: 'left' as const },
        { id: 'EXIT_3', label: 'EXIT 3', color: '#3b82f6', fromX: 89.8, toX: 94.8, y: 14.0, align: 'right' as const },
        { id: 'EXIT_4', label: 'EXIT 4', color: '#f97316', fromX: 89.8, toX: 94.8, y: 54.0, align: 'right' as const },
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
        ctx.font = 'bold 1.2px ui-sans-serif, system-ui, sans-serif';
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
          ctx.fillStyle = '#131a2a';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.lineWidth = 0.25;
          ctx.beginPath();
          ctx.roundRect(minX, topY, maxX - minX, bandHeight - 2.5, 0.8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#cbd5e1';
          ctx.font = 'bold 1.5px ui-sans-serif, system-ui, sans-serif';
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
          ctx.strokeStyle = '#24314a';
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

      // Highlighted Bottleneck Overlay in Mode B
      if (highlightedEdge) {
        const u = nodeMap.get(highlightedEdge.from);
        const v = nodeMap.get(highlightedEdge.to);
        if (u && v && (selectedFloor === 0 || u.floor === selectedFloor || v.floor === selectedFloor)) {
          const p1 = getRenderPos(u);
          const p2 = getRenderPos(v);
          drawHighlightedEdgeOverlay(ctx, p1.x, p1.y, p2.x, p2.y, highlightedEdge.widthM);
        }
      }

      for (const node of building.nodes) {
        if (selectedFloor !== 0 && node.floor !== selectedFloor) continue;
        const p = getRenderPos(node);

        if (node.type === 'ROOM') {
          const theme = ZONE_PALETTE[node.zoneId ?? ''] ?? ZONE_PALETTE.ZONE_WEST;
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
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.roundRect(p.x - 3.6, p.y - 1.5, 7.2, 3.0, 0.5);
          ctx.fill();

          ctx.fillStyle = '#052e16';
          ctx.font = 'bold 1.0px ui-sans-serif, system-ui, sans-serif';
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

      const radius = agent.state === 'QUEUED' ? 0.48 : agent.state === 'WAITING' ? 0.34 : 0.42;
      ctx.beginPath();
      ctx.arc(ax, ay, radius, 0, Math.PI * 2);

      if (agent.state === 'QUEUED') {
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 0.09;
        ctx.stroke();
      } else if (agent.state === 'MOVING') {
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
        ctx.strokeStyle = '#0b0f19';
        ctx.lineWidth = 0.11;
        ctx.stroke();
      } else if (agent.state === 'WAITING') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
        ctx.fill();
      } else {
        ctx.fillStyle = '#e879f9';
        ctx.fill();
      }
    }

    // =========================================================================
    // RENDER CRISP ROOM & STAIR LABELS ABOVE OCCUPANT DOTS
    // =========================================================================
    if (isBuilding6) {
      const stairsForegroundMeta = [
        { x: 26.8, y: 14.0, label: 'NW Stair', place: 'above' as const },
        { x: 71.2, y: 14.0, label: 'NE Stair', place: 'above' as const },
        { x: 26.8, y: 54.0, label: 'SW Stair', place: 'below' as const },
        { x: 71.2, y: 54.0, label: 'SE Stair', place: 'below' as const },
      ];
      for (const st of stairsForegroundMeta) {
        drawVectorStairForegroundBadge(ctx, st.x, st.y, 3.4, 2.4, st.label, st.place);
      }
      for (const node of building.nodes) {
        if (node.type !== 'ROOM') continue;
        const isActiveFloor = selectedFloor === 0 || node.floor === selectedFloor;
        const assignedStair = roomStairAssignments?.[node.id];
        const effectiveZoneId =
          (assignedStair ? STAIR_TO_ZONE_ID[assignedStair] : undefined) ?? node.zoneId ?? '';
        const theme = ZONE_PALETTE[effectiveZoneId] ?? DEFAULT_ROOM_THEME;
        const shortNum = node.id.replace('R_', '');
        const subParts = node.label.split('·');
        const sub = subParts.length > 1 ? subParts[1].trim() : '';
        const remaining = waitingCountsByRoom.get(node.id) ?? 0;
        const roomDelay = roomDelaysS?.[node.id] ?? 0;

        ctx.save();
        if (!isActiveFloor) ctx.globalAlpha = 0.25;

        // Dark backplate so light typography stays crisp over waiting occupant dots
        ctx.fillStyle = remaining > 0 ? 'rgba(11, 15, 25, 0.84)' : 'rgba(11, 15, 25, 0.5)';
        ctx.beginPath();
        ctx.roundRect(node.x - 2.2, node.y - 1.55, 4.4, 3.1, 0.35);
        ctx.fill();

        ctx.fillStyle = theme.text;
        ctx.font = 'bold 1.25px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(shortNum, node.x, node.y - (sub ? 0.85 : 0.35));

        if (sub) {
          ctx.font = '500 0.84px ui-sans-serif, system-ui, sans-serif';
          ctx.fillText(sub, node.x, node.y + 0.35);
        }
        if (remaining > 0) {
          ctx.font = 'bold 0.78px ui-sans-serif, system-ui, sans-serif';
          ctx.fillStyle = theme.stroke;
          const remainingText =
            lang === 'th' ? `${remaining} คน` : `${remaining} ${t.leftWord}`;
          const statusLabel = roomDelay > 0 ? `${remaining} · +${roomDelay}s` : remainingText;
          ctx.fillText(statusLabel, node.x, node.y + (sub ? 1.25 : 0.85));
        }

        ctx.restore();
      }
    } else {
      for (const node of building.nodes) {
        if (selectedFloor !== 0 && node.floor !== selectedFloor) continue;
        const bandIndex = floors.indexOf(node.floor);
        const yOffset =
          selectedFloor === 0
            ? (bandIndex >= 0 ? bandIndex : 0) * bandHeightB + 4 - minYB
            : 0;
        const px = node.x;
        const py = node.y + yOffset;

        if (node.type === 'STAIR') {
          drawVectorStairForegroundBadge(
            ctx,
            px,
            py,
            3.2,
            2.4,
            node.stairwellId ?? 'Stair',
            'above'
          );
          continue;
        }
        if (node.type !== 'ROOM') continue;
        const assignedStair = roomStairAssignments?.[node.id];
        const effectiveZoneId =
          (assignedStair ? STAIR_TO_ZONE_ID[assignedStair] : undefined) ?? node.zoneId ?? '';
        const theme = ZONE_PALETTE[effectiveZoneId] ?? ZONE_PALETTE.ZONE_WEST;
        const remaining = waitingCountsByRoom.get(node.id) ?? 0;
        const roomDelay = roomDelaysS?.[node.id] ?? 0;

        ctx.fillStyle = remaining > 0 ? 'rgba(11, 15, 25, 0.84)' : 'rgba(11, 15, 25, 0.5)';
        ctx.beginPath();
        ctx.roundRect(px - 2.6, py - 1.4, 5.2, 2.8, 0.35);
        ctx.fill();

        ctx.fillStyle = theme.text;
        ctx.font = 'bold 1.1px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.label, px, py - 0.55);

        ctx.font = '600 0.82px ui-sans-serif, system-ui, sans-serif';
        ctx.fillStyle = theme.stroke;
        const remainingText =
          lang === 'th' ? `${remaining} คน` : `${remaining} ${t.leftWord}`;
        const statusLabel = roomDelay > 0 ? `${remaining} · +${roomDelay}s` : remainingText;
        ctx.fillText(statusLabel, px, py + 0.65);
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
    highlightedEdge,
    roomStairAssignments,
    roomDelaysS,
    lang,
    t.leftWord,
  ]);

  return (
    <div className="flex flex-col">
      {/* Canvas Viewport */}
      <div className="relative w-full h-[240px] sm:h-[380px] lg:h-[430px] xl:h-[450px] bg-[#0b0f19] overflow-hidden select-none">
        <canvas
          ref={canvasRef}
          aria-label={t.canvasAria}
          className="w-full h-full cursor-grab active:cursor-grabbing block"
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        />

        {/* Top-left floating floor + bottleneck highlight pill */}
        <div className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-140px)] flex flex-wrap items-center gap-2">
          <div className="truncate px-2.5 py-1 rounded-md bg-[#131a2a]/92 border border-white/[0.1] text-xs font-medium text-slate-200">
            {selectedFloor === 0 ? t.allFloorsOverview : `${t.floorSinglePrefix} ${selectedFloor}`}
            <span className="hidden sm:inline text-slate-400"> · {t.panZoomHint}</span>
          </div>

          {activePlanLabel && (
            <div
              title={activePlanLabel}
              className="hidden sm:inline-flex items-center gap-1.5 truncate px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-xs font-medium text-emerald-200"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
              <span className="truncate">{t.optimalPlanBadge}</span>
            </div>
          )}

          {highlightedEdgeLabel && (
            <div className="pointer-events-auto inline-flex items-center gap-1.5 truncate px-2.5 py-1 rounded-md bg-amber-500/15 border border-amber-400/40 text-xs font-medium text-amber-200">
              <Crosshair className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">{t.segmentPrefix} {highlightedEdgeLabel}</span>
              {onClearHighlight && (
                <button
                  type="button"
                  onClick={onClearHighlight}
                  className="ml-0.5 p-0.5 rounded hover:bg-amber-400/20 text-amber-200 cursor-pointer"
                  aria-label={t.clearSegmentAria}
                  title={t.clearSegmentAria}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Viewport Zoom Controls (top-right) */}
        <div className="absolute top-3 right-3 flex items-center gap-1 p-1 rounded-lg bg-[#131a2a]/95 border border-white/[0.1]">
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(45.0, s * 1.18))}
            className="p-1.5 rounded-md text-slate-300 hover:bg-[#1c253b] hover:text-slate-50 transition-colors cursor-pointer"
            title={t.zoomIn}
            aria-label={t.zoomIn}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(2.0, s * 0.84))}
            className="p-1.5 rounded-md text-slate-300 hover:bg-[#1c253b] hover:text-slate-50 transition-colors cursor-pointer"
            title={t.zoomOut}
            aria-label={t.zoomOut}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={autoFitView}
            className="p-1.5 rounded-md text-slate-300 hover:bg-[#1c253b] hover:text-slate-50 transition-colors cursor-pointer"
            title={t.fitScreen}
            aria-label={t.fitScreen}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Active Plan Strip (avoids covering canvas rooms on 390px screens) */}
      {activePlanLabel && (
        <div className="sm:hidden border-t border-white/[0.08] bg-[#131a2a] px-4 py-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-300">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{t.optimalPlanBadge} · {activePlanLabel}</span>
        </div>
      )}

      {/* Clean Docked Legend Strip below canvas */}
      <div className="border-t border-white/[0.08] bg-[#131a2a] px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-slate-300">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-slate-100">{t.occupantsLegendTitle}</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
            {t.waitingStartLegend}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
            {t.movingLegend}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            {t.queuedLegend}
          </span>
        </div>

        {showHeatmap && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-100">{t.densityLegendTitle}</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/60 border border-emerald-400/50" />
              &lt;1.0 {lang === 'th' ? 'คน/ตร.ม.' : 'p/m²'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500/80" />
              1.0–2.0
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-orange-500/85" />
              2.0–3.0
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-500" />
              &ge;3.0 {t.criticalWord}
            </span>
          </div>
        )}
      </div>

      {/* Zone Quick Key for Courtyard 4-Zone Model */}
      {isBuilding6 && (
        <div className="border-t border-white/[0.08] bg-[#0b0f19]/75 px-4 py-2 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-x-4 gap-y-1.5 text-[11px] font-medium">
          {roomStairAssignments && Object.keys(roomStairAssignments).length > 0 ? (
            <>
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-pink-500/20 border border-pink-400 shrink-0" />
                <span>
                  <strong className="text-pink-300">
                    {lang === 'th' ? 'ชมพู · บันได SW:' : 'Pink · SW Stair:'}
                  </strong>{' '}
                  {lang === 'th' ? 'ลงทางออก 1' : 'Assigned to Exit 1'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-emerald-500/20 border border-emerald-400 shrink-0" />
                <span>
                  <strong className="text-emerald-300">
                    {lang === 'th' ? 'เขียว · บันได NW:' : 'Green · NW Stair:'}
                  </strong>{' '}
                  {lang === 'th' ? 'ลงทางออก 2' : 'Assigned to Exit 2'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-blue-500/20 border border-blue-400 shrink-0" />
                <span>
                  <strong className="text-blue-300">
                    {lang === 'th' ? 'น้ำเงิน · บันได NE:' : 'Blue · NE Stair:'}
                  </strong>{' '}
                  {lang === 'th' ? 'ลงทางออก 3' : 'Assigned to Exit 3'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-orange-500/20 border border-orange-400 shrink-0" />
                <span>
                  <strong className="text-orange-300">
                    {lang === 'th' ? 'ส้ม · บันได SE:' : 'Orange · SE Stair:'}
                  </strong>{' '}
                  {lang === 'th' ? 'ลงทางออก 4' : 'Assigned to Exit 4'}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-pink-500/20 border border-pink-400 shrink-0" />
                <span>
                  <strong className="text-pink-300">
                    {lang === 'th' ? 'ชมพู · ทางออก 1:' : 'Pink · Exit 1:'}
                  </strong>{' '}
                  6215–16, 6312–17
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-emerald-500/20 border border-emerald-400 shrink-0" />
                <span>
                  <strong className="text-emerald-300">
                    {lang === 'th' ? 'เขียว · ทางออก 2:' : 'Green · Exit 2:'}
                  </strong>{' '}
                  621–23, 6217, 631–33, 6318
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-blue-500/20 border border-blue-400 shrink-0" />
                <span>
                  <strong className="text-blue-300">
                    {lang === 'th' ? 'น้ำเงิน · ทางออก 3:' : 'Blue · Exit 3:'}
                  </strong>{' '}
                  624–26, 634–36
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <span className="w-3 h-3 rounded-xs bg-orange-500/20 border border-orange-400 shrink-0" />
                <span>
                  <strong className="text-orange-300">
                    {lang === 'th' ? 'ส้ม · ทางออก 4:' : 'Orange · Exit 4:'}
                  </strong>{' '}
                  627–629, 6210–6214, 637–639, 6310–6311
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
