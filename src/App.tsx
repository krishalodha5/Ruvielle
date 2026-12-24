/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, LogOut, ShieldCheck, Upload, X } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthScreen } from './components/AuthScreen';
import { Blueprint2DView } from './components/Blueprint2DView';
import { ObjectInspectorBar } from './components/ObjectInspectorBar';
import { Scene3DViewport } from './components/Scene3DViewport';
import { SceneErrorBoundary } from './components/SceneErrorBoundary';
import { ScheduleView } from './components/ScheduleView';
import type { PublicUser } from './lib/authTypes';
import { rasterizeLayoutToPngDataUrl } from './lib/blueprintRaster';
import { computeLayoutStats } from './lib/geometryMath';
import {
  normalizeLayoutPayload,
  type DetectedObject,
  type FloorPlanLayout,
} from './lib/layoutSchema';
import { SAMPLE_LAYOUTS } from './lib/sampleLayouts';

type ViewMode = 'workspace' | '2d' | '3d' | 'schedule' | 'admin';

const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  // Auth session held strictly in React memory — never persisted in browser storage.
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);

  const [layouts, setLayouts] = useState<FloorPlanLayout[]>(SAMPLE_LAYOUTS);
  const [activeLayoutId, setActiveLayoutId] = useState<string>(SAMPLE_LAYOUTS[0].id);
  const [viewMode, setViewMode] = useState<ViewMode>('workspace');
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisLabel, setAnalysisLabel] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = currentUser?.role === 'admin';

  const activeLayout = useMemo(
    () => layouts.find((l) => l.id === activeLayoutId) ?? layouts[0],
    [layouts, activeLayoutId]
  );

  const selectedObject = useMemo(
    () => activeLayout.objects.find((o) => o.id === selectedObjectId) ?? null,
    [activeLayout, selectedObjectId]
  );

  const stats = useMemo(() => computeLayoutStats(activeLayout), [activeLayout]);

  const handleForceSignOut = useCallback((message?: string) => {
    setAuthToken(null);
    setCurrentUser(null);
    setLayouts(SAMPLE_LAYOUTS);
    setActiveLayoutId(SAMPLE_LAYOUTS[0].id);
    setSelectedObjectId(null);
    setViewMode('workspace');
    setErrorMessage(message ?? null);
  }, []);

  const handleAuthenticated = useCallback((token: string, user: PublicUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    setViewMode('workspace');
    setErrorMessage(null);
  }, []);

  const handleLogout = useCallback(async () => {
    const token = authToken;
    handleForceSignOut();
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  }, [authToken, handleForceSignOut]);

  // Load caller's saved server-side layouts on sign-in
  useEffect(() => {
    if (!authToken) return;
    let active = true;
    fetch('/api/layouts', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then(async (res) => {
        if (res.status === 401) {
          if (active) handleForceSignOut('Your session expired. Please sign in again.');
          return null;
        }
        if (!res.ok) return null;
        return (await res.json()) as { layouts?: FloorPlanLayout[] };
      })
      .then((data) => {
        if (!active || !data?.layouts) return;
        setLayouts([...data.layouts, ...SAMPLE_LAYOUTS]);
      })
      .catch(() => {
        // Keep sample layouts available if offline
      });
    return () => {
      active = false;
    };
  }, [authToken, handleForceSignOut]);

  // Escape clears selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedObjectId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateActiveLayout = useCallback(
    (updater: (prev: FloorPlanLayout) => FloorPlanLayout) => {
      setLayouts((prev) =>
        prev.map((l) => (l.id === activeLayoutId ? updater(l) : l))
      );
    },
    [activeLayoutId]
  );

  const handleUpdateObject = useCallback(
    (updated: DetectedObject) => {
      updateActiveLayout((prev) => ({
        ...prev,
        objects: prev.objects.map((o) => (o.id === updated.id ? updated : o)),
      }));
    },
    [updateActiveLayout]
  );

  const handleAddObject = useCallback(
    (obj: DetectedObject) => {
      updateActiveLayout((prev) => ({
        ...prev,
        objects: [...prev.objects, obj],
      }));
      setSelectedObjectId(obj.id);
    },
    [updateActiveLayout]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      updateActiveLayout((prev) => ({
        ...prev,
        objects: prev.objects.filter((o) => o.id !== id),
      }));
      setSelectedObjectId((curr) => (curr === id ? null : curr));
    },
    [updateActiveLayout]
  );

  const handleFocus3D = useCallback((id: string) => {
    setSelectedObjectId(id);
    setViewMode((curr) => (curr === '2d' || curr === 'schedule' || curr === 'admin' ? 'workspace' : curr));
    setFocusTrigger((n) => n + 1);
  }, []);

  const prepareImageForAnalysis = useCallback(
    async (dataUrl: string, mimeType: string): Promise<{ dataUrl: string; mimeType: string }> => {
      // Skip re-encoding if already compact and standard.
      if (dataUrl.length < 900_000 && mimeType !== 'image/webp') {
        return { dataUrl, mimeType };
      }
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1600;
          const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
          const targetW = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
          const targetH = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
          if (scale === 1 && dataUrl.length < 1_800_000) {
            resolve({ dataUrl, mimeType });
            return;
          }
          try {
            const canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve({ dataUrl, mimeType });
              return;
            }
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, targetW, targetH);
            ctx.drawImage(img, 0, 0, targetW, targetH);
            const optimized = canvas.toDataURL('image/jpeg', 0.86);
            if (optimized.length > 0 && optimized.length < dataUrl.length) {
              resolve({ dataUrl: optimized, mimeType: 'image/jpeg' });
            } else {
              resolve({ dataUrl, mimeType });
            }
          } catch {
            resolve({ dataUrl, mimeType });
          }
        };
        img.onerror = () => resolve({ dataUrl, mimeType });
        img.src = dataUrl;
      });
    },
    []
  );

  const analyzeImageDataUrl = useCallback(
    async (dataUrl: string, mimeType: string, fileName: string) => {
      if (!authToken) return;
      setErrorMessage(null);
      setIsAnalyzing(true);
      setAnalysisLabel(`Identifying walls, rooms, and objects in ${fileName}…`);
      try {
        const prepared = await prepareImageForAnalysis(dataUrl, mimeType);
        const res = await fetch('/api/analyze-drawing', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            imageBase64: prepared.dataUrl,
            mimeType: prepared.mimeType,
            fileName,
          }),
        });
        if (res.status === 401) {
          handleForceSignOut('Your session expired. Please sign in again.');
          return;
        }
        const payload = (await res.json().catch(() => ({}))) as {
          layout?: unknown;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(payload.error || `Analysis failed with status ${res.status}.`);
        }

        const cleanName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        const normalized = normalizeLayoutPayload(payload.layout, {
          name: cleanName || 'Uploaded Floor Plan',
          sourceImageDataUrl: dataUrl,
        });

        setLayouts((prev) => [normalized, ...prev]);
        setActiveLayoutId(normalized.id);
        setSelectedObjectId(null);
        setViewMode('workspace');

        // Persist user layout to backend account storage (best effort)
        void fetch('/api/layouts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ layout: normalized }),
        }).catch(() => {});
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to analyze this drawing. Please try again.';
        setErrorMessage(msg);
      } finally {
        setIsAnalyzing(false);
        setAnalysisLabel('');
      }
    },
    [authToken, handleForceSignOut, prepareImageForAnalysis]
  );

  const handleFileSelected = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (!ACCEPTED_TYPES.has(file.type)) {
        setErrorMessage('Please upload a PNG, JPG, or WebP image of your 2D drawing.');
        return;
      }
      if (file.size > 7 * 1024 * 1024) {
        setErrorMessage('Image file is larger than 7 MB. Please resize or compress it first.');
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        await analyzeImageDataUrl(dataUrl, file.type, file.name);
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to read image file.');
      }
    },
    [analyzeImageDataUrl]
  );

  const handleRescanActive = useCallback(async () => {
    const dataUrl =
      activeLayout.sourceImageDataUrl ?? rasterizeLayoutToPngDataUrl(activeLayout);
    const mimeMatch = dataUrl.match(/^data:([^;]+);base64,/i);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    await analyzeImageDataUrl(dataUrl, mime, `${activeLayout.name}.png`);
  }, [activeLayout, analyzeImageDataUrl]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  if (!authToken || !currentUser) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const navItems: Array<{ id: ViewMode; label: string }> = [
    { id: 'workspace', label: 'Workspace' },
    { id: '2d', label: '2D Plan' },
    { id: '3d', label: '3D Layout' },
    { id: 'schedule', label: 'Schedule' },
    ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin' }] : []),
  ];

  const mobileNavItems: Array<{ id: ViewMode; label: string }> = [
    { id: 'workspace', label: 'Split' },
    { id: '2d', label: '2D Plan' },
    { id: '3d', label: '3D View' },
    { id: 'schedule', label: 'Schedule' },
    ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin' }] : []),
  ];

  return (
    <div
      className="h-screen w-screen overflow-hidden flex flex-col bg-[#F4F5F7] text-[#14181F]"
      data-state={isAnalyzing ? 'analyzing' : 'ready'}
      data-layout-id={activeLayout.id}
      data-object-count={activeLayout.objects.length}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging && viewMode !== 'admin') setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      {/* Hidden File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label="Upload 2D drawing file"
        onChange={(e) => {
          void handleFileSelected(e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />

      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="h-14 px-4 sm:px-6 bg-white border-b border-[#DCE1E8] flex items-center justify-between gap-4 sm:gap-8 shrink-0 z-30">
        <button
          type="button"
          onClick={() => setViewMode('workspace')}
          className="font-display text-lg font-bold tracking-tight text-[#14181F] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ruvielle
        </button>

        <nav aria-label="Primary views" className="hidden md:flex items-center gap-6">
          {navItems.map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setViewMode(tab.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  active ? 'text-[#14181F]' : 'text-[#5A6475] hover:text-[#14181F]'
                }`}
              >
                {tab.id === 'admin' && (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                )}
                {tab.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#1D4ED8]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isAnalyzing}
          className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          Upload Drawing
        </button>
      </header>

      {/* Mobile Primary View Switcher */}
      <nav
        aria-label="Mobile views"
        className="flex md:hidden items-center justify-around px-2 bg-white border-b border-[#DCE1E8] shrink-0"
      >
        {mobileNavItems.map((tab) => {
          const active = viewMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setViewMode(tab.id)}
              className={`relative py-2.5 px-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'text-[#1D4ED8]' : 'text-[#5A6475]'
              }`}
            >
              {tab.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-1 right-1 h-0.5 bg-[#1D4ED8]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Secondary Project Strip */}
      <div className="px-6 py-2 bg-[#FAFBFD] border-b border-[#DCE1E8] flex flex-wrap items-center justify-between gap-3 shrink-0">
        {viewMode !== 'admin' ? (
          <div className="flex items-center gap-2 overflow-x-auto max-w-full">
            <span className="text-xs text-[#5A6475] mr-1 whitespace-nowrap">Plans</span>
            <div className="flex items-center gap-1 p-0.5 bg-[#EBEEF2] rounded-lg">
              {layouts.map((item) => {
                const active = item.id === activeLayout.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveLayoutId(item.id);
                      setSelectedObjectId(null);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-[#14181F] shadow-xs'
                        : 'text-[#5A6475] hover:text-[#14181F]'
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="text-xs text-[#5A6475]">Owner Administration</div>
        )}

        <div className="flex items-center gap-3 ml-auto">
          {viewMode !== 'admin' && (
            <div className="hidden lg:flex items-center gap-2 text-xs text-[#5A6475] whitespace-nowrap">
              <span className="font-mono tabular-nums">{stats.totalAreaSqm.toFixed(1)} m²</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{stats.roomCount} rooms</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{stats.wallCount} walls</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{stats.objectCount} objects</span>
            </div>
          )}

          <div className="flex items-center gap-2 pl-2 border-l border-[#DCE1E8]">
            <span className="text-xs font-medium text-[#14181F] whitespace-nowrap">
              {currentUser.username}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#5A6475] hover:text-[#14181F] hover:bg-[#EBEEF2] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Error Alert Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="px-6 py-2.5 bg-red-50 border-b border-red-200 flex items-center justify-between gap-3 text-xs text-red-800 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
            <span className="truncate sm:whitespace-normal">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error message"
            className="p-1 rounded hover:bg-red-100 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Drafting Workspace */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        {viewMode === 'workspace' && (
          <div className="h-full w-full grid grid-cols-1 lg:grid-cols-12 min-h-0">
            <div className="lg:col-span-5 h-full min-h-[280px] border-b lg:border-b-0 lg:border-r border-[#DCE1E8] overflow-hidden">
              <Blueprint2DView
                layout={activeLayout}
                selectedObjectId={selectedObjectId}
                onSelectObject={setSelectedObjectId}
                onRescanWithAI={() => void handleRescanActive()}
                isAnalyzing={isAnalyzing}
                isExpanded={false}
                onToggleExpand={() => setViewMode('2d')}
              />
            </div>
            <div className="lg:col-span-7 h-full min-h-[300px] overflow-hidden">
              <SceneErrorBoundary resetKey={activeLayout.id}>
                <Scene3DViewport
                  layout={activeLayout}
                  selectedObjectId={selectedObjectId}
                  onSelectObject={setSelectedObjectId}
                  focusTrigger={focusTrigger}
                />
              </SceneErrorBoundary>
            </div>
          </div>
        )}

        {viewMode === '2d' && (
          <Blueprint2DView
            layout={activeLayout}
            selectedObjectId={selectedObjectId}
            onSelectObject={setSelectedObjectId}
            onRescanWithAI={() => void handleRescanActive()}
            isAnalyzing={isAnalyzing}
            isExpanded={true}
            onToggleExpand={() => setViewMode('workspace')}
          />
        )}

        {viewMode === '3d' && (
          <SceneErrorBoundary resetKey={activeLayout.id}>
            <Scene3DViewport
              layout={activeLayout}
              selectedObjectId={selectedObjectId}
              onSelectObject={setSelectedObjectId}
              focusTrigger={focusTrigger}
            />
          </SceneErrorBoundary>
        )}

        {viewMode === 'schedule' && (
          <ScheduleView
            layout={activeLayout}
            selectedObjectId={selectedObjectId}
            onSelectObject={setSelectedObjectId}
            onInspectIn3D={handleFocus3D}
            onUpdateObject={handleUpdateObject}
            onAddObject={handleAddObject}
            onDeleteObject={handleDeleteObject}
          />
        )}

        {viewMode === 'admin' && isAdmin && (
          <AdminDashboardView authToken={authToken} />
        )}

        {/* Drag-and-Drop Overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-40 bg-[#1D4ED8]/10 border-2 border-dashed border-[#1D4ED8] flex items-center justify-center pointer-events-none">
            <div className="bg-white border border-[#DCE1E8] rounded-xl px-6 py-4 shadow-md text-center">
              <Upload className="w-6 h-6 text-[#1D4ED8] mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#14181F]">Drop 2D drawing to analyze</p>
              <p className="text-xs text-[#5A6475] mt-0.5">PNG, JPG, or WebP floor plan</p>
            </div>
          </div>
        )}

        {/* Vision AI Analyzing Overlay */}
        {isAnalyzing && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-40 bg-white/85 flex items-center justify-center p-6"
          >
            <div className="bg-white border border-[#DCE1E8] rounded-xl px-8 py-6 shadow-sm text-center max-w-sm">
              <Loader2
                className="w-6 h-6 text-[#1D4ED8] animate-spin mx-auto mb-3"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[#14181F]">Analyzing 2D Drawing</p>
              <p className="text-xs text-[#5A6475] mt-1">{analysisLabel}</p>
            </div>
          </div>
        )}
      </main>

      {/* Docked Contextual Object Inspector (never obscures 3D center) */}
      {selectedObject && viewMode !== 'schedule' && viewMode !== 'admin' && (
        <ObjectInspectorBar
          layout={activeLayout}
          object={selectedObject}
          onChange={handleUpdateObject}
          onDelete={handleDeleteObject}
          onFocus3D={handleFocus3D}
          onClose={() => setSelectedObjectId(null)}
        />
      )}
    </div>
  );
}
