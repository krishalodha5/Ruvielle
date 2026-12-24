import { useMemo, useState } from 'react';
import { Box, Crosshair, Download, Eye, EyeOff, Plus, Search, Trash2 } from 'lucide-react';
import {
  computeLayoutStats,
  createDefaultObject,
  exportLayoutToOBJ,
  planSizeToMeters,
} from '../lib/geometryMath';
import {
  ALL_CATEGORIES,
  CATEGORY_META,
  getCategoryMeta,
  type DetectedObject,
  type FloorPlanLayout,
  type ObjectCategory,
  type ObjectGroup,
} from '../lib/layoutSchema';

interface ScheduleViewProps {
  layout: FloorPlanLayout;
  selectedObjectId: string | null;
  onSelectObject: (id: string) => void;
  onInspectIn3D: (id: string) => void;
  onUpdateObject: (updated: DetectedObject) => void;
  onAddObject: (obj: DetectedObject) => void;
  onDeleteObject: (id: string) => void;
}

const GROUP_FILTERS: Array<{ id: 'all' | ObjectGroup; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'vehicle', label: 'Vehicles' },
  { id: 'opening', label: 'Openings' },
  { id: 'seating', label: 'Seating' },
  { id: 'table', label: 'Tables' },
  { id: 'sleeping', label: 'Sleeping' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'bath', label: 'Bath' },
  { id: 'utility', label: 'Utility' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'storage', label: 'Storage' },
  { id: 'decor', label: 'Decor' },
  { id: 'other', label: 'Other' },
];

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ScheduleView({
  layout,
  selectedObjectId,
  onSelectObject,
  onInspectIn3D,
  onUpdateObject,
  onAddObject,
  onDeleteObject,
}: ScheduleViewProps) {
  const [groupFilter, setGroupFilter] = useState<'all' | ObjectGroup>('all');
  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState<ObjectCategory>('sofa');
  const [newLabel, setNewLabel] = useState('');
  const [newRoom, setNewRoom] = useState(layout.rooms[0]?.name ?? '');

  const stats = useMemo(() => computeLayoutStats(layout), [layout]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return layout.objects.filter((obj) => {
      const meta = getCategoryMeta(obj.category);
      if (groupFilter !== 'all' && meta.group !== groupFilter) return false;
      if (q) {
        const hay = `${obj.label} ${meta.label} ${obj.roomName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [layout.objects, groupFilter, query]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim() || CATEGORY_META[newCategory].label;
    const obj = createDefaultObject(newCategory, layout, {
      label,
      roomName: newRoom.trim() || undefined,
    });
    onAddObject(obj);
    setNewLabel('');
    setShowAddForm(false);
  };

  const handleExportJSON = () => {
    const safeName = layout.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const clean = { ...layout, sourceImageDataUrl: undefined };
    triggerDownload(`${safeName}-layout.json`, JSON.stringify(clean, null, 2), 'application/json');
  };

  const handleExportOBJ = () => {
    const safeName = layout.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const objText = exportLayoutToOBJ(layout);
    triggerDownload(`${safeName}-model.obj`, objText, 'text/plain;charset=utf-8');
  };

  return (
    <div className="h-full overflow-auto bg-[#F4F5F7] px-6 py-6">
      <div className="max-w-[1200px] mx-auto space-y-6">
        {/* Heading + Export Actions */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DCE1E8] pb-5">
          <div>
            <h1 className="text-2xl font-display font-semibold tracking-tight text-[#14181F]">
              Object Schedule
            </h1>
            <p className="mt-1 text-sm text-[#5A6475]">
              {layout.name} · {stats.totalAreaSqm.toFixed(1)} m² total · {stats.wallCount} walls ·{' '}
              {stats.visibleObjectCount} of {stats.objectCount} objects visible
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DCE1E8] bg-white text-[#14181F] hover:bg-[#EBEEF2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={handleExportOBJ}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#14181F] text-white hover:bg-[#242B36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Box className="w-3.5 h-3.5" aria-hidden="true" />
              Export 3D OBJ
            </button>
          </div>
        </div>

        {/* Clean Unboxed KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-1">
          <div>
            <p className="text-xs text-[#5A6475]">Floor Area</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-medium text-[#14181F]">
              {stats.totalAreaSqm.toFixed(1)} m²
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5A6475]">Rooms Identified</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-medium text-[#14181F]">
              {stats.roomCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5A6475]">Wall Segments</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-medium text-[#14181F]">
              {stats.wallCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#5A6475]">Avg Confidence</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-medium text-[#14181F]">
              {stats.objectCount > 0 ? `${Math.round(stats.avgConfidence * 100)}%` : '—'}
            </p>
          </div>
        </div>

        {/* Filter Bar + Search + Add Object */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EBEEF2] rounded-lg overflow-x-auto max-w-full">
            {GROUP_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setGroupFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  groupFilter === f.id
                    ? 'bg-white text-[#14181F] shadow-xs'
                    : 'text-[#5A6475] hover:text-[#14181F]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#5A6475]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search objects…"
                aria-label="Search detected objects"
                className="w-48 pl-8 pr-3 py-1.5 text-xs bg-white border border-[#DCE1E8] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Object
            </button>
          </div>
        </div>

        {/* Inline Add Object Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="flex flex-wrap items-end gap-3 p-4 rounded-xl bg-white border border-[#DCE1E8]"
          >
            <label className="flex flex-col gap-1 text-xs font-medium text-[#5A6475]">
              Category
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as ObjectCategory)}
                className="px-2.5 py-1.5 text-xs text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
              >
                {ALL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#5A6475]">
              Label
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder={CATEGORY_META[newCategory].label}
                className="w-44 px-2.5 py-1.5 text-xs text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#5A6475]">
              Room
              <input
                type="text"
                value={newRoom}
                onChange={(e) => setNewRoom(e.target.value)}
                placeholder="Living Room"
                className="w-36 px-2.5 py-1.5 text-xs text-[#14181F] bg-[#FAFBFD] border border-[#DCE1E8] rounded-md focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>
            <button
              type="submit"
              className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              Add to Layout
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs font-medium rounded-md text-[#5A6475] hover:bg-[#EBEEF2] transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}

        {/* Inventory Table */}
        <div className="bg-white border border-[#DCE1E8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE1E8] bg-[#FAFBFD] text-xs font-medium text-[#5A6475]">
                  <th className="py-3 px-4">Object</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4 text-right">W × D × H (m)</th>
                  <th className="py-3 px-4 text-right">Confidence</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F5] text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-[#5A6475]">
                      No objects match the current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((obj) => {
                    const meta = getCategoryMeta(obj.category);
                    const dims = planSizeToMeters(
                      obj.width,
                      obj.depth,
                      layout.floorWidthM,
                      layout.floorDepthM
                    );
                    const isSelected = obj.id === selectedObjectId;
                    const isHidden = obj.visible === false;
                    return (
                      <tr
                        key={obj.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-[#1D4ED8]/6' : 'hover:bg-[#FAFBFD]'
                        } ${isHidden ? 'opacity-55' : ''}`}
                        onClick={() => onSelectObject(obj.id)}
                      >
                        <td className="py-2.5 px-4 font-medium text-[#14181F]">
                          {obj.label}
                        </td>
                        <td className="py-2.5 px-4 text-[#5A6475]">{meta.label}</td>
                        <td className="py-2.5 px-4 text-[#5A6475]">{obj.roomName ?? '—'}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#14181F]">
                          {dims.width.toFixed(2)} × {dims.depth.toFixed(2)} × {obj.height.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#5A6475]">
                          {Math.round(obj.confidence * 100)}%
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onInspectIn3D(obj.id);
                              }}
                              aria-label={`Locate ${obj.label} in 3D`}
                              title="Focus in 3D"
                              className="p-1.5 rounded-md text-[#5A6475] hover:bg-[#EBEEF2] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                            >
                              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpdateObject({ ...obj, visible: isHidden });
                              }}
                              aria-label={isHidden ? `Show ${obj.label}` : `Hide ${obj.label}`}
                              title={isHidden ? 'Show object' : 'Hide object'}
                              className="p-1.5 rounded-md text-[#5A6475] hover:bg-[#EBEEF2] hover:text-[#14181F] transition-colors cursor-pointer"
                            >
                              {isHidden ? (
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteObject(obj.id);
                              }}
                              aria-label={`Delete ${obj.label}`}
                              title="Delete object"
                              className="p-1.5 rounded-md text-[#5A6475] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
