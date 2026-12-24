import { Crosshair, Eye, EyeOff, Trash2, X } from 'lucide-react';
import { metersToPlanSize, planSizeToMeters } from '../lib/geometryMath';
import {
  ALL_CATEGORIES,
  CATEGORY_META,
  clamp,
  getCategoryMeta,
  type DetectedObject,
  type FloorPlanLayout,
  type ObjectCategory,
} from '../lib/layoutSchema';

interface ObjectInspectorBarProps {
  layout: FloorPlanLayout;
  object: DetectedObject;
  onChange: (updated: DetectedObject) => void;
  onDelete: (id: string) => void;
  onFocus3D: (id: string) => void;
  onClose: () => void;
}

const MATERIAL_SWATCHES = [
  '#4E5D6C',
  '#1E3A8A',
  '#B91C1C',
  '#8C6849',
  '#C5AA8B',
  '#D6DAE0',
  '#4F7754',
  '#A5754F',
  '#272E3A',
  '#E5E0D7',
];

export function ObjectInspectorBar({
  layout,
  object,
  onChange,
  onDelete,
  onFocus3D,
  onClose,
}: ObjectInspectorBarProps) {
  const dims = planSizeToMeters(
    object.width,
    object.depth,
    layout.floorWidthM,
    layout.floorDepthM
  );
  const meta = getCategoryMeta(object.category);

  const updateDimension = (axis: 'width' | 'depth', meters: number) => {
    const safeM = clamp(meters, 0.15, axis === 'width' ? layout.floorWidthM : layout.floorDepthM);
    const plan = metersToPlanSize(
      axis === 'width' ? safeM : dims.width,
      axis === 'depth' ? safeM : dims.depth,
      layout.floorWidthM,
      layout.floorDepthM
    );
    onChange({
      ...object,
      width: Math.max(12, Number(plan.width.toFixed(1))),
      depth: Math.max(12, Number(plan.depth.toFixed(1))),
    });
  };

  const handleCategoryChange = (nextCat: ObjectCategory) => {
    const nextMeta = CATEGORY_META[nextCat];
    onChange({
      ...object,
      category: nextCat,
      height: nextMeta.defaultH,
      color: nextMeta.defaultColor,
    });
  };

  return (
    <section
      aria-label={`Inspector for ${object.label}`}
      className="border-t border-[#DCE1E8] bg-white px-4 py-3 shrink-0"
    >
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-end justify-between gap-4">
        {/* Identity Fields */}
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-[11px] font-medium text-[#5A6475]">
            Object Name
            <input
              type="text"
              value={object.label}
              onChange={(e) => onChange({ ...object, label: e.target.value })}
              className="w-40 px-2.5 py-1.5 text-xs text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px] font-medium text-[#5A6475]">
            Category
            <select
              value={object.category}
              onChange={(e) => handleCategoryChange(e.target.value as ObjectCategory)}
              className="px-2.5 py-1.5 text-xs text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
            >
              {ALL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-[11px] font-medium text-[#5A6475]">
            Width (m)
            <input
              type="number"
              step={0.1}
              min={0.2}
              max={layout.floorWidthM}
              value={Number(dims.width.toFixed(2))}
              onChange={(e) => updateDimension('width', Number(e.target.value))}
              className="w-20 px-2 py-1.5 text-xs font-mono tabular-nums text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px] font-medium text-[#5A6475]">
            Depth (m)
            <input
              type="number"
              step={0.1}
              min={0.2}
              max={layout.floorDepthM}
              value={Number(dims.depth.toFixed(2))}
              onChange={(e) => updateDimension('depth', Number(e.target.value))}
              className="w-20 px-2 py-1.5 text-xs font-mono tabular-nums text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px] font-medium text-[#5A6475]">
            Height (m)
            <input
              type="number"
              step={0.05}
              min={0.03}
              max={9.5}
              value={Number(object.height.toFixed(2))}
              onChange={(e) => onChange({ ...object, height: clamp(Number(e.target.value), 0.03, 9.5) })}
              className="w-20 px-2 py-1.5 text-xs font-mono tabular-nums text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px] font-medium text-[#5A6475]">
            Rotation (°)
            <input
              type="number"
              step={15}
              min={0}
              max={360}
              value={Math.round(object.rotation)}
              onChange={(e) =>
                onChange({ ...object, rotation: ((Number(e.target.value) % 360) + 360) % 360 })
              }
              className="w-20 px-2 py-1.5 text-xs font-mono tabular-nums text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[#5A6475]">Finish</span>
            <div className="flex items-center gap-1.5 pb-1">
              {MATERIAL_SWATCHES.map((swatch) => {
                const active = (object.color ?? meta.defaultColor).toLowerCase() === swatch.toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Set color ${swatch}`}
                    onClick={() => onChange({ ...object, color: swatch })}
                    className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                      active ? 'border-[#1D4ED8] scale-110 ring-2 ring-[#1D4ED8]/25' : 'border-black/15 hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-mono tabular-nums text-[#5A6475] mr-1">
            {Math.round(object.confidence * 100)}% conf
          </span>
          <button
            type="button"
            onClick={() => onFocus3D(object.id)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#DCE1E8] bg-white text-[#14181F] hover:bg-[#EBEEF2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
            Focus 3D
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...object, visible: object.visible === false })}
            aria-label={object.visible === false ? `Show ${object.label}` : `Hide ${object.label}`}
            className="p-1.5 rounded-md border border-[#DCE1E8] text-[#5A6475] hover:bg-[#EBEEF2] hover:text-[#14181F] transition-colors cursor-pointer"
          >
            {object.visible === false ? (
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onDelete(object.id)}
            aria-label={`Delete ${object.label}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-red-200 text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Delete
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="p-1.5 rounded-md text-[#5A6475] hover:bg-[#EBEEF2] hover:text-[#14181F] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
