import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Maximize2, Minimize2, ScanSearch, ZoomIn, ZoomOut } from 'lucide-react';
import { computeRoomAreaSqm } from '../lib/geometryMath';
import {
  getCategoryMeta,
  normalizeAiObjectAxes,
  type DetectedObject,
  type FloorPlanLayout,
} from '../lib/layoutSchema';

interface Blueprint2DViewProps {
  layout: FloorPlanLayout;
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  onRescanWithAI?: () => void;
  isAnalyzing?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

function renderCadObjectSymbol(obj: DetectedObject, selected: boolean) {
  const stroke = selected ? '#1D4ED8' : '#1E293B';
  const sw = selected ? 2.8 : 1.5;
  const fill = selected ? 'rgba(29, 78, 216, 0.14)' : 'rgba(255, 255, 255, 0.85)';
  const w = obj.width;
  const d = obj.depth;
  const hw = w / 2;
  const hd = d / 2;

  switch (obj.category) {
    case 'rug':
      return (
        <rect
          x={-hw}
          y={-hd}
          width={w}
          height={d}
          fill="rgba(203, 195, 182, 0.25)"
          stroke={selected ? '#1D4ED8' : '#94A3B8'}
          strokeWidth={1.2}
          strokeDasharray="6 4"
        />
      );
    case 'sofa':
    case 'armchair':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-hw + 4} y={-hd + 3} width={w - 8} height={Math.max(8, d * 0.24)} rx={2} fill="none" stroke={stroke} strokeWidth={1.1} />
          <line x1={0} y1={-hd + d * 0.28} x2={0} y2={hd - 3} stroke={stroke} strokeWidth={1} strokeOpacity={0.5} />
        </g>
      );
    case 'bed':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} />
          {/* Two pillows */}
          <rect x={-hw + 8} y={-hd + 8} width={hw - 12} height={Math.max(14, d * 0.2)} rx={3} fill="none" stroke={stroke} strokeWidth={1.1} />
          <rect x={4} y={-hd + 8} width={hw - 12} height={Math.max(14, d * 0.2)} rx={3} fill="none" stroke={stroke} strokeWidth={1.1} />
          {/* Duvet fold */}
          <line x1={-hw} y1={-hd + d * 0.36} x2={hw} y2={-hd + d * 0.36} stroke={stroke} strokeWidth={1.3} />
          <line x1={-hw} y1={-hd + d * 0.44} x2={hw} y2={-hd + d * 0.44} stroke={stroke} strokeWidth={0.9} strokeDasharray="5 3" />
        </g>
      );
    case 'stove':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx={-w * 0.22} cy={-d * 0.2} r={Math.min(w, d) * 0.14} fill="none" stroke={stroke} strokeWidth={1.2} />
          <circle cx={w * 0.22} cy={-d * 0.2} r={Math.min(w, d) * 0.14} fill="none" stroke={stroke} strokeWidth={1.2} />
          <circle cx={-w * 0.22} cy={d * 0.2} r={Math.min(w, d) * 0.14} fill="none" stroke={stroke} strokeWidth={1.2} />
          <circle cx={w * 0.22} cy={d * 0.2} r={Math.min(w, d) * 0.14} fill="none" stroke={stroke} strokeWidth={1.2} />
        </g>
      );
    case 'bathtub':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={8} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-hw + 8} y={-hd + 8} width={Math.max(4, w - 16)} height={Math.max(4, d - 16)} rx={10} fill="none" stroke={stroke} strokeWidth={1.1} />
          <circle cx={-hw + 18} cy={0} r={3.5} fill={stroke} />
        </g>
      );
    case 'shower':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} fill="rgba(220,235,245,0.45)" stroke={stroke} strokeWidth={sw} />
          <line x1={-hw} y1={-hd} x2={hw} y2={hd} stroke={stroke} strokeWidth={0.9} strokeOpacity={0.5} />
          <line x1={hw} y1={-hd} x2={-hw} y2={hd} stroke={stroke} strokeWidth={0.9} strokeOpacity={0.5} />
          <circle cx={0} cy={0} r={4} fill={stroke} />
        </g>
      );
    case 'toilet':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d * 0.34} rx={2} fill={fill} stroke={stroke} strokeWidth={sw} />
          <ellipse cx={0} cy={d * 0.14} rx={w * 0.44} ry={d * 0.36} fill={fill} stroke={stroke} strokeWidth={sw} />
        </g>
      );
    case 'plant':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(w, d) * 0.46} fill="rgba(79,119,84,0.18)" stroke={selected ? '#1D4ED8' : '#3F6B47'} strokeWidth={sw} />
          <path
            d={`M0,${-hd * 0.7} L0,${hd * 0.7} M${-hw * 0.7},0 L${hw * 0.7},0 M${-hw * 0.48},${-hd * 0.48} L${hw * 0.48},${hd * 0.48} M${hw * 0.48},${-hd * 0.48} L${-hw * 0.48},${hd * 0.48}`}
            stroke={selected ? '#1D4ED8' : '#3F6B47'}
            strokeWidth={1.1}
          />
        </g>
      );
    case 'door':
      return (
        <g>
          <line x1={-hw} y1={0} x2={hw} y2={0} stroke="#FFFFFF" strokeWidth={18} />
          <line x1={-hw} y1={0} x2={-hw} y2={w * 0.85} stroke={selected ? '#1D4ED8' : '#7F5C42'} strokeWidth={2.4} />
          <path
            d={`M ${hw} 0 A ${w} ${w} 0 0 1 ${-hw} ${w * 0.85}`}
            fill="none"
            stroke={selected ? '#1D4ED8' : '#94A3B8'}
            strokeWidth={1.3}
            strokeDasharray="4 3"
          />
        </g>
      );
    case 'window':
      return (
        <g>
          <rect x={-hw} y={-8} width={w} height={16} fill="#E0F2FE" stroke={selected ? '#1D4ED8' : '#0284C7'} strokeWidth={1.6} />
          <line x1={-hw} y1={0} x2={hw} y2={0} stroke={selected ? '#1D4ED8' : '#0284C7'} strokeWidth={1.2} />
        </g>
      );
    case 'chair':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-hw + 2} y={-hd + 2} width={w - 4} height={Math.max(5, d * 0.22)} fill={stroke} opacity={0.22} />
        </g>
      );
    case 'car': {
      const swapAxes = w > d * 1.2;
      const cw = swapAxes ? d : w;
      const cl = swapAxes ? w : d;
      const chW = cw / 2;
      const chL = cl / 2;
      return (
        <g transform={swapAxes ? 'rotate(-90)' : undefined}>
          {/* Four wheels */}
          <rect x={-chW - 2.5} y={-cl * 0.36} width={5} height={cl * 0.19} rx={1.5} fill="#1E293B" />
          <rect x={chW - 2.5} y={-cl * 0.36} width={5} height={cl * 0.19} rx={1.5} fill="#1E293B" />
          <rect x={-chW - 2.5} y={cl * 0.17} width={5} height={cl * 0.19} rx={1.5} fill="#1E293B" />
          <rect x={chW - 2.5} y={cl * 0.17} width={5} height={cl * 0.19} rx={1.5} fill="#1E293B" />
          {/* Car body */}
          <rect x={-chW} y={-chL} width={cw} height={cl} rx={cw * 0.22} fill={selected ? 'rgba(29,78,216,0.18)' : 'rgba(59,89,120,0.14)'} stroke={stroke} strokeWidth={sw} />
          {/* Cabin roof & windshields (+Y = front) */}
          <rect x={-chW * 0.8} y={-cl * 0.28} width={cw * 0.8} height={cl * 0.54} rx={cw * 0.14} fill="rgba(255,255,255,0.85)" stroke={stroke} strokeWidth={1.2} />
          <path d={`M ${-chW * 0.72} ${cl * 0.18} Q 0 ${cl * 0.32} ${chW * 0.72} ${cl * 0.18} L ${chW * 0.68} ${cl * 0.04} L ${-chW * 0.68} ${cl * 0.04} Z`} fill="rgba(125,175,212,0.55)" stroke={stroke} strokeWidth={1} />
          <path d={`M ${-chW * 0.68} ${-cl * 0.26} Q 0 ${-cl * 0.36} ${chW * 0.68} ${-cl * 0.26} L ${chW * 0.64} ${-cl * 0.16} L ${-chW * 0.64} ${-cl * 0.16} Z`} fill="rgba(125,175,212,0.45)" stroke={stroke} strokeWidth={1} />
          {/* Headlights */}
          <rect x={-chW * 0.72} y={chL - 3.5} width={cw * 0.22} height={3.5} rx={1} fill="#F59E0B" />
          <rect x={chW * 0.28} y={chL - 3.5} width={cw * 0.22} height={3.5} rx={1} fill="#F59E0B" />
          {/* Side mirrors */}
          <rect x={-chW - 4} y={cl * 0.12} width={4} height={6} rx={1} fill={stroke} />
          <rect x={chW} y={cl * 0.12} width={4} height={6} rx={1} fill={stroke} />
        </g>
      );
    }
    case 'motorcycle':
    case 'bicycle': {
      const swapAxes = w > d * 1.25;
      const mw = swapAxes ? d : w;
      const ml = swapAxes ? w : d;
      return (
        <g transform={swapAxes ? 'rotate(-90)' : undefined}>
          <rect x={-mw * 0.18} y={-ml * 0.45} width={mw * 0.36} height={ml * 0.9} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={-mw * 0.48} y1={ml * 0.22} x2={mw * 0.48} y2={ml * 0.22} stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
          <circle cx={0} cy={-ml * 0.32} r={Math.max(3, mw * 0.12)} fill={stroke} />
          <circle cx={0} cy={ml * 0.34} r={Math.max(3, mw * 0.12)} fill={stroke} />
        </g>
      );
    }
    case 'garage_door':
      return (
        <g>
          <line x1={-hw} y1={0} x2={hw} y2={0} stroke="#FFFFFF" strokeWidth={18} />
          <rect x={-hw} y={-6} width={w} height={12} fill="rgba(148,163,184,0.28)" stroke={selected ? '#1D4ED8' : '#475569'} strokeWidth={2} />
          <line x1={-hw + 6} y1={0} x2={hw - 6} y2={0} stroke={selected ? '#1D4ED8' : '#64748B'} strokeWidth={1.2} strokeDasharray="6 4" />
        </g>
      );
    case 'washer':
    case 'dryer':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx={0} cy={d * 0.06} r={Math.min(w, d) * 0.28} fill="rgba(148,163,184,0.22)" stroke={stroke} strokeWidth={1.2} />
          <line x1={-hw + 4} y1={-hd + 6} x2={hw - 4} y2={-hd + 6} stroke={stroke} strokeWidth={1.1} />
        </g>
      );
    case 'fireplace':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} fill="rgba(82,88,102,0.22)" stroke={stroke} strokeWidth={sw} />
          <rect x={-w * 0.32} y={-d * 0.2} width={w * 0.64} height={d * 0.6} fill="rgba(234,88,12,0.16)" stroke={selected ? '#1D4ED8' : '#EA580C'} strokeWidth={1.2} />
          <line x1={-w * 0.22} y1={0} x2={w * 0.22} y2={d * 0.3} stroke="#EA580C" strokeWidth={1.1} />
          <line x1={w * 0.22} y1={0} x2={-w * 0.22} y2={d * 0.3} stroke="#EA580C" strokeWidth={1.1} />
        </g>
      );
    case 'pool':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={6} fill="rgba(56,163,199,0.26)" stroke={selected ? '#1D4ED8' : '#0284C7'} strokeWidth={sw + 0.5} />
          <rect x={-hw + 6} y={-hd + 6} width={Math.max(4, w - 12)} height={Math.max(4, d - 12)} rx={4} fill="rgba(125,211,252,0.28)" stroke="#0284C7" strokeWidth={1} strokeOpacity={0.6} />
          <path d={`M ${-hw * 0.55} ${-hd * 0.15} Q ${-hw * 0.25} ${-hd * 0.28} 0 ${-hd * 0.15} T ${hw * 0.55} ${-hd * 0.15}`} fill="none" stroke="#0284C7" strokeWidth={1} strokeOpacity={0.6} />
          <path d={`M ${-hw * 0.55} ${hd * 0.2} Q ${-hw * 0.25} ${hd * 0.08} 0 ${hd * 0.2} T ${hw * 0.55} ${hd * 0.2}`} fill="none" stroke="#0284C7" strokeWidth={1} strokeOpacity={0.6} />
        </g>
      );
    case 'tree':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(w, d) * 0.48} fill="rgba(63,107,71,0.22)" stroke={selected ? '#1D4ED8' : '#2F5D3A'} strokeWidth={sw} />
          <circle cx={-w * 0.14} cy={-d * 0.12} r={Math.min(w, d) * 0.22} fill="rgba(79,125,77,0.25)" stroke="#2F5D3A" strokeWidth={0.9} />
          <circle cx={w * 0.16} cy={d * 0.1} r={Math.min(w, d) * 0.2} fill="rgba(79,125,77,0.25)" stroke="#2F5D3A" strokeWidth={0.9} />
          <circle cx={0} cy={0} r={Math.max(3, Math.min(w, d) * 0.08)} fill="#5C4430" />
        </g>
      );
    case 'bush':
      return (
        <rect x={-hw} y={-hd} width={w} height={d} rx={Math.min(w, d) * 0.42} fill="rgba(75,122,75,0.26)" stroke={selected ? '#1D4ED8' : '#3F6B47'} strokeWidth={sw} />
      );
    case 'bench':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={2} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={-hw + 2} y1={-d * 0.15} x2={hw - 2} y2={-d * 0.15} stroke={stroke} strokeWidth={0.9} />
          <line x1={-hw + 2} y1={d * 0.15} x2={hw - 2} y2={d * 0.15} stroke={stroke} strokeWidth={0.9} />
        </g>
      );
    case 'fence':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} fill="none" stroke={selected ? '#1D4ED8' : '#57534E'} strokeWidth={2} strokeDasharray="8 4" />
          <line x1={-hw} y1={0} x2={hw} y2={0} stroke={selected ? '#1D4ED8' : '#57534E'} strokeWidth={1.6} />
        </g>
      );
    case 'patio_umbrella':
      return (
        <g>
          <circle cx={0} cy={0} r={Math.min(w, d) * 0.48} fill="rgba(214,206,190,0.38)" stroke={selected ? '#1D4ED8' : '#78716C'} strokeWidth={sw} />
          <path d={`M ${-hw * 0.68} 0 L ${hw * 0.68} 0 M 0 ${-hd * 0.68} L 0 ${hd * 0.68} M ${-hw * 0.48} ${-hd * 0.48} L ${hw * 0.48} ${hd * 0.48} M ${hw * 0.48} ${-hd * 0.48} L ${-hw * 0.48} ${hd * 0.48}`} stroke="#78716C" strokeWidth={0.9} />
          <circle cx={0} cy={0} r={3.5} fill="#57534E" />
        </g>
      );
    case 'piano':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={5} fill="rgba(37,43,51,0.16)" stroke={stroke} strokeWidth={sw} />
          <rect x={-hw + 4} y={hd - Math.max(10, d * 0.2)} width={w - 8} height={Math.max(8, d * 0.17)} fill="#FFFFFF" stroke={stroke} strokeWidth={1} />
        </g>
      );
    case 'gym_equipment':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={3} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-hw + 5} y={-hd + 4} width={w - 10} height={Math.max(8, d * 0.16)} fill="#334155" opacity={0.35} />
        </g>
      );
    case 'beam':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} fill="rgba(75,85,99,0.16)" stroke={selected ? '#1D4ED8' : '#334155'} strokeWidth={1.3} strokeDasharray="8 4" />
          <line x1={-hw} y1={0} x2={hw} y2={0} stroke={selected ? '#1D4ED8' : '#475569'} strokeWidth={1} strokeOpacity={0.7} />
        </g>
      );
    case 'kitchen_island':
    case 'kitchen_counter':
    case 'vanity':
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={-w * 0.24} y={-d * 0.25} width={w * 0.34} height={d * 0.5} rx={3} fill="none" stroke={stroke} strokeWidth={1} />
        </g>
      );
    default:
      return (
        <g>
          <rect x={-hw} y={-hd} width={w} height={d} rx={2} fill={fill} stroke={stroke} strokeWidth={sw} />
          {obj.category === 'other' && (
            <line x1={-hw + 3} y1={-hd + 3} x2={hw - 3} y2={hd - 3} stroke={stroke} strokeWidth={0.9} strokeOpacity={0.35} />
          )}
        </g>
      );
  }
}

export function Blueprint2DView({
  layout,
  selectedObjectId,
  onSelectObject,
  onRescanWithAI,
  isAnalyzing = false,
  isExpanded = false,
  onToggleExpand,
}: Blueprint2DViewProps) {
  const [zoom, setZoom] = useState(1);
  const [showOverlays, setShowOverlays] = useState(true);
  const [hoveredObjectId, setHoveredObjectId] = useState<string | null>(null);
  const [imgAspect, setImgAspect] = useState<number | null>(null);

  const isUploaded = Boolean(layout.sourceImageDataUrl);
  const svgAspect = layout.floorWidthM / layout.floorDepthM;
  const viewH = Math.round(1000 / Math.max(0.45, Math.min(2.2, svgAspect)));
  const uploadedAspect = imgAspect ?? svgAspect;
  const uploadedViewH = Math.round(1000 / Math.max(0.35, Math.min(3.0, uploadedAspect)));

  const scaleY = (v: number) => (v / 1000) * viewH;
  const scaleUploadedY = (v: number) => (v / 1000) * uploadedViewH;

  // Reset cached image aspect ratio whenever the active drawing changes.
  useEffect(() => {
    setImgAspect(null);
    setHoveredObjectId(null);
  }, [layout.id, layout.sourceImageDataUrl]);

  // Allow Escape key to exit expanded 2D full-screen view cleanly.
  useEffect(() => {
    if (!isExpanded || !onToggleExpand) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.key === 'Escape') {
        onToggleExpand();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded, onToggleExpand]);

  // Compute upright screen-aligned boxes for uploaded drawing overlays and filter overlapping static labels.
  const uploadedOverlayItems = useMemo(() => {
    if (!isUploaded) return [];
    const visible = layout.objects.filter((o) => o.visible !== false);
    const placedLabels: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

    return visible.map((obj) => {
      const safeRot = Number.isFinite(obj.rotation) ? obj.rotation : 0;
      const rad = (safeRot * Math.PI) / 180;
      const isQuarterTurn = Math.abs(Math.sin(rad)) > 0.7;
      // Ensure local-vs-image orientation is consistent for both old and newly scanned layouts.
      const normalized = normalizeAiObjectAxes(obj.category, obj.width, obj.depth, safeRot);
      const boxW = isQuarterTurn ? normalized.depth : normalized.width;
      const boxD = isQuarterTurn ? normalized.width : normalized.depth;
      const boxH = scaleUploadedY(boxD);
      const cx = obj.x;
      const cy = scaleUploadedY(obj.y);

      const labelText = obj.label.length > 18 ? `${obj.label.slice(0, 17)}…` : obj.label;
      const estW = Math.max(44, labelText.length * 6.8 + 12);
      const estH = 18;
      const lx = Math.min(1000 - estW / 2 - 4, Math.max(estW / 2 + 4, cx));
      const ly = Math.max(estH + 4, cy - boxH / 2 - 5);
      const rect = { x1: lx - estW / 2, y1: ly - estH, x2: lx + estW / 2, y2: ly };

      const collides = placedLabels.some(
        (p) => rect.x1 < p.x2 + 4 && rect.x2 > p.x1 - 4 && rect.y1 < p.y2 + 2 && rect.y2 > p.y1 - 2
      );
      const showStaticLabel =
        obj.id === selectedObjectId ||
        obj.id === hoveredObjectId ||
        (!collides && (visible.length <= 18 || isExpanded));
      if (showStaticLabel) {
        placedLabels.push(rect);
      }

      return {
        obj,
        cx,
        cy,
        boxW,
        boxH,
        labelText,
        lx,
        ly,
        estW,
        estH,
        showStaticLabel,
      };
    });
  }, [isUploaded, layout.objects, uploadedViewH, selectedObjectId, hoveredObjectId, isExpanded]);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#FAFBFD] overflow-hidden select-none">
      {/* Subtle 2D Drafting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[#DCE1E8] bg-white">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-[#14181F] whitespace-nowrap">
            {isUploaded ? 'Source Drawing' : '2D Floor Plan'}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-slate-300">
            ·
          </span>
          <span className="hidden sm:inline text-xs text-[#5A6475] font-mono tabular-nums truncate">
            {layout.objects.length} objects
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setShowOverlays((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showOverlays
                ? 'bg-[#1D4ED8]/8 border-[#1D4ED8]/30 text-[#1D4ED8]'
                : 'bg-white border-[#DCE1E8] text-[#5A6475] hover:text-[#14181F]'
            }`}
          >
            {showOverlays ? (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            Overlays
          </button>

          {onRescanWithAI && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={onRescanWithAI}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-[#DCE1E8] bg-white text-[#14181F] hover:bg-[#EBEEF2] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ScanSearch className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              {isAnalyzing ? 'Scanning…' : 'Scan with AI'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out 2D plan"
            className="p-1.5 rounded-md text-[#5A6475] hover:bg-[#EBEEF2] hover:text-[#14181F] transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset zoom to 100%"
            title="Reset zoom to 100%"
            className="text-[11px] font-mono tabular-nums text-[#5A6475] hover:text-[#14181F] hover:bg-[#EBEEF2] rounded px-1.5 py-1 min-w-[44px] text-center transition-colors cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in 2D plan"
            title="Zoom in"
            className="p-1.5 rounded-md text-[#5A6475] hover:bg-[#EBEEF2] hover:text-[#14181F] transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (onToggleExpand) {
                onToggleExpand();
              } else {
                setZoom(1);
              }
            }}
            aria-label={isExpanded ? 'Exit full screen' : 'Expand 2D plan to full screen'}
            title={isExpanded ? 'Exit full screen (Esc)' : 'Full screen'}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              isExpanded
                ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] hover:bg-[#1D4ED8]/15'
                : 'text-[#5A6475] hover:bg-[#EBEEF2] hover:text-[#14181F]'
            }`}
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Drafting Sheet Area */}
      <div className="relative flex-1 overflow-auto flex items-start sm:items-center justify-center p-4 bg-[#F1F3F6]">
        <div
          className="relative bg-white border border-[#DCE1E8] shadow-xs rounded-lg overflow-hidden transition-transform duration-150 origin-top sm:origin-center"
          style={{
            transform: `scale(${zoom})`,
            width: '100%',
            maxWidth: isExpanded ? '1280px' : '780px',
          }}
        >
          {isUploaded ? (
            <div className="relative w-full">
              <img
                src={layout.sourceImageDataUrl}
                alt={`Uploaded 2D architectural drawing: ${layout.name}`}
                referrerPolicy="no-referrer"
                className="block w-full h-auto"
                onLoad={(e) => {
                  const target = e.currentTarget;
                  if (target.naturalWidth > 0 && target.naturalHeight > 0) {
                    setImgAspect(target.naturalWidth / target.naturalHeight);
                  }
                }}
              />
              {showOverlays && (
                <svg
                  viewBox={`0 0 1000 ${uploadedViewH}`}
                  className="absolute inset-0 w-full h-full"
                  onClick={() => onSelectObject(null)}
                >
                  {/* Detected wall centerlines */}
                  {layout.walls.map((w) => (
                    <line
                      key={w.id}
                      x1={w.x1}
                      y1={scaleUploadedY(w.y1)}
                      x2={w.x2}
                      y2={scaleUploadedY(w.y2)}
                      stroke={w.exterior ? '#0F172A' : '#334155'}
                      strokeOpacity={0.45}
                      strokeWidth={w.exterior ? 6 : 3.8}
                      strokeLinecap="square"
                    />
                  ))}
                  {/* Axis-aligned object bounding boxes (never double-rotated) */}
                  {uploadedOverlayItems.map(({ obj, cx, cy, boxW, boxH }) => {
                    const selected = obj.id === selectedObjectId;
                    const hovered = obj.id === hoveredObjectId;
                    const meta = getCategoryMeta(obj.category);
                    return (
                      <rect
                        key={obj.id}
                        x={cx - boxW / 2}
                        y={cy - boxH / 2}
                        width={boxW}
                        height={boxH}
                        fill={
                          selected
                            ? 'rgba(29,78,216,0.22)'
                            : hovered
                              ? `${meta.overlayColor}2B`
                              : `${meta.overlayColor}14`
                        }
                        stroke={selected ? '#1D4ED8' : meta.overlayColor}
                        strokeWidth={selected ? 3.2 : hovered ? 2.6 : 1.8}
                        rx={3}
                        className="cursor-pointer transition-opacity"
                        onMouseEnter={() => setHoveredObjectId(obj.id)}
                        onMouseLeave={() => setHoveredObjectId((curr) => (curr === obj.id ? null : curr))}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectObject(obj.id);
                        }}
                      />
                    );
                  })}
                  {/* Upright non-overlapping labels layered cleanly above boxes */}
                  {uploadedOverlayItems.map((item) => {
                    const { obj, lx, ly, estW, estH, labelText, showStaticLabel } = item;
                    const selected = obj.id === selectedObjectId;
                    const hovered = obj.id === hoveredObjectId;
                    if (!showStaticLabel && !selected && !hovered) return null;
                    const meta = getCategoryMeta(obj.category);
                    return (
                      <g key={`lbl-${obj.id}`} className="pointer-events-none">
                        <rect
                          x={lx - estW / 2}
                          y={ly - estH}
                          width={estW}
                          height={estH}
                          rx={4}
                          fill={selected ? '#1D4ED8' : 'rgba(255,255,255,0.92)'}
                          stroke={selected ? '#1D4ED8' : hovered ? meta.overlayColor : 'rgba(148,163,184,0.65)'}
                          strokeWidth={selected || hovered ? 1.4 : 0.8}
                        />
                        <text
                          x={lx}
                          y={ly - 5}
                          textAnchor="middle"
                          fontSize={10.5}
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          fontWeight={600}
                          fill={selected ? '#FFFFFF' : '#0F172A'}
                        >
                          {labelText}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>
          ) : (
            <svg
              viewBox={`0 0 1000 ${viewH}`}
              className="block w-full h-auto"
              role="img"
              aria-label={`2D architectural floor plan of ${layout.name}`}
              onClick={() => onSelectObject(null)}
            >
              <defs>
                <pattern id="cad-grid" width="50" height="50" patternUnits="userSpaceOnUse">
                  <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#E8ECF1" strokeWidth="1" />
                </pattern>
              </defs>
              <rect x="0" y="0" width="1000" height={viewH} fill="url(#cad-grid)" />

              {/* Outer architectural dimension ticks */}
              <g stroke="#64748B" strokeWidth="1.2">
                <line x1="60" y1="28" x2="940" y2="28" />
                <line x1="60" y1="20" x2="60" y2="36" />
                <line x1="940" y1="20" x2="940" y2="36" />
                <line x1="26" y1={scaleY(80)} x2="26" y2={scaleY(920)} />
                <line x1="18" y1={scaleY(80)} x2="34" y2={scaleY(80)} />
                <line x1="18" y1={scaleY(920)} x2="34" y2={scaleY(920)} />
              </g>
              <text
                x="500"
                y="21"
                textAnchor="middle"
                fontSize="16"
                fontFamily="IBM Plex Mono, monospace"
                fill="#475569"
              >
                {layout.floorWidthM.toFixed(1)} m
              </text>
              <text
                x="18"
                y={viewH / 2}
                textAnchor="middle"
                fontSize="16"
                fontFamily="IBM Plex Mono, monospace"
                fill="#475569"
                transform={`rotate(-90 18 ${viewH / 2})`}
              >
                {layout.floorDepthM.toFixed(1)} m
              </text>

              {/* Subtle room zone fills */}
              {layout.rooms.map((room) => {
                const tint =
                  room.type === 'bathroom' || room.type === 'kitchen' || room.type === 'laundry'
                    ? 'rgba(206, 219, 230, 0.34)'
                    : room.type === 'garage' || room.type === 'driveway' || room.type === 'industrial'
                      ? 'rgba(174, 181, 190, 0.32)'
                      : room.type === 'garden' || room.type === 'exterior'
                        ? 'rgba(165, 192, 152, 0.28)'
                        : room.type === 'terrace' || room.type === 'pool_deck'
                          ? 'rgba(214, 208, 196, 0.3)'
                          : 'rgba(216, 200, 178, 0.22)';
                return (
                  <rect
                    key={room.id}
                    x={room.x}
                    y={scaleY(room.y)}
                    width={room.width}
                    height={scaleY(room.depth)}
                    fill={tint}
                  />
                );
              })}

              {/* Interactive CAD furniture & fixture symbols */}
              {layout.objects
                .filter(
                  (o) =>
                    o.visible !== false &&
                    o.category !== 'door' &&
                    o.category !== 'window' &&
                    o.category !== 'garage_door'
                )
                .map((obj) => {
                  const selected = obj.id === selectedObjectId;
                  return (
                    <g
                      key={obj.id}
                      transform={`translate(${obj.x}, ${scaleY(obj.y)}) rotate(${Number.isFinite(obj.rotation) ? obj.rotation : 0})`}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={`Select ${obj.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectObject(obj.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectObject(obj.id);
                        }
                      }}
                    >
                      {renderCadObjectSymbol(
                        { ...obj, depth: scaleY(obj.depth) },
                        selected
                      )}
                      {showOverlays && selected && (
                        <rect
                          x={-obj.width / 2 - 5}
                          y={-scaleY(obj.depth) / 2 - 5}
                          width={obj.width + 10}
                          height={scaleY(obj.depth) + 10}
                          fill="none"
                          stroke="#1D4ED8"
                          strokeWidth="2.5"
                          strokeDasharray="6 3"
                          rx={4}
                        />
                      )}
                    </g>
                  );
                })}

              {/* Structural Walls (solid architectural poché) */}
              {layout.walls.map((wall) => (
                <line
                  key={wall.id}
                  x1={wall.x1}
                  y1={scaleY(wall.y1)}
                  x2={wall.x2}
                  y2={scaleY(wall.y2)}
                  stroke={wall.exterior ? '#14181F' : '#334155'}
                  strokeWidth={wall.exterior ? 14 : 9}
                  strokeLinecap="square"
                />
              ))}

              {/* Doors, Garage Doors & Windows rendered on top of wall openings */}
              {layout.objects
                .filter(
                  (o) =>
                    o.visible !== false &&
                    (o.category === 'door' || o.category === 'window' || o.category === 'garage_door')
                )
                .map((obj) => {
                  const selected = obj.id === selectedObjectId;
                  return (
                    <g
                      key={obj.id}
                      transform={`translate(${obj.x}, ${scaleY(obj.y)}) rotate(${Number.isFinite(obj.rotation) ? obj.rotation : 0})`}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={`Select ${obj.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectObject(obj.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectObject(obj.id);
                        }
                      }}
                    >
                      {renderCadObjectSymbol({ ...obj, depth: scaleY(obj.depth) }, selected)}
                    </g>
                  );
                })}

              {/* Crisp architectural room labels layered cleanly over plan symbols */}
              {layout.rooms.map((room) => {
                const area = computeRoomAreaSqm(room, layout.floorWidthM, layout.floorDepthM);
                return (
                  <g key={`rl-${room.id}`} className="pointer-events-none">
                    <text
                      x={room.x + room.width / 2}
                      y={scaleY(room.y + room.depth / 2) - 4}
                      textAnchor="middle"
                      fontSize="14.5"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                      fill="#334155"
                      style={{ paintOrder: 'stroke', stroke: 'rgba(255,255,255,0.92)', strokeWidth: 5 }}
                    >
                      {room.name}
                    </text>
                    <text
                      x={room.x + room.width / 2}
                      y={scaleY(room.y + room.depth / 2) + 13}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#64748B"
                      style={{ paintOrder: 'stroke', stroke: 'rgba(255,255,255,0.92)', strokeWidth: 4 }}
                    >
                      {area.toFixed(1)} m²
                    </text>
                  </g>
                );
              })}

              {/* Vision AI Bounding Box Overlays */}
              {showOverlays &&
                layout.objects
                  .filter((o) => o.visible !== false && o.category !== 'rug')
                  .map((obj) => {
                    const selected = obj.id === selectedObjectId;
                    const meta = getCategoryMeta(obj.category);
                    if (!selected) {
                      return (
                        <circle
                          key={`pin-${obj.id}`}
                          cx={obj.x}
                          cy={scaleY(obj.y)}
                          r={3.2}
                          fill={meta.overlayColor}
                          fillOpacity={0.55}
                          className="pointer-events-none"
                        />
                      );
                    }
                    return (
                      <g key={`lbl-${obj.id}`} className="pointer-events-none">
                        <rect
                          x={obj.x - 56}
                          y={Math.max(8, scaleY(obj.y - obj.depth / 2) - 34)}
                          width={112}
                          height={22}
                          rx={4}
                          fill="#1D4ED8"
                        />
                        <text
                          x={obj.x}
                          y={Math.max(23, scaleY(obj.y - obj.depth / 2) - 19)}
                          textAnchor="middle"
                          fontSize="11.5"
                          fontWeight="600"
                          fontFamily="Plus Jakarta Sans, sans-serif"
                          fill="#FFFFFF"
                        >
                          {obj.label.slice(0, 16)}
                        </text>
                      </g>
                    );
                  })}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
}
