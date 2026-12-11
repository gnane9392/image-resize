import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BatchQueueView } from './components/BatchQueueView';
import { CompareViewport } from './components/CompareViewport';
import { DynamicUrlView } from './components/DynamicUrlView';
import { ImageQueueRail } from './components/ImageQueueRail';
import { InspectorPanel } from './components/InspectorPanel';
import { MobileBottomNav } from './components/MobileBottomNav';
import { PresetsView } from './components/PresetsView';
import { TopBar } from './components/TopBar';
import {
  buildOutputFilename,
  decodeImageDimensions,
  detectAvifEncodeSupport,
  downloadBatchAsZip,
  parseSettingsFromQuery,
  processImageBlob,
  triggerBlobDownload,
} from './lib/imageEngine';
import { BUILT_IN_PRESETS, DEFAULT_SETTINGS, SAMPLE_ASSETS } from './lib/presets';
import type {
  ImageItem,
  ProcessSettings,
  ResizePreset,
  RuntimePreference,
  WorkspaceTab,
} from './lib/types';

const CUSTOM_PRESETS_STORAGE_KEY = 'pixelpress_custom_presets_v1';
const THEME_STORAGE_KEY = 'pixelpress_theme_v1';

function loadLocalCustomPresets(): ResizePreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalCustomPresets(presets: ResizePreset[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota issues
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [mobileStudioPane, setMobileStudioPane] = useState<'controls' | 'queue'>('controls');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [settings, setSettings] = useState<ProcessSettings>(DEFAULT_SETTINGS);
  const [items, setItems] = useState<ImageItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [avifSupported, setAvifSupported] = useState(false);
  const [serverAvailable, setServerAvailable] = useState(false);
  const [runtimePreference, setRuntimePreference] = useState<RuntimePreference>('auto');
  const [customPresets, setCustomPresets] = useState<ResizePreset[]>(() =>
    loadLocalCustomPresets(),
  );

  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const itemsRef = useRef<ImageItem[]>([]);
  itemsRef.current = items;
  const activeRunCounterRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [darkMode]);

  // Detect browser AVIF encode support + Express server availability + dynamic presets sync
  useEffect(() => {
    let cancelled = false;
    detectAvifEncodeSupport().then((ok) => {
      if (!cancelled) setAvifSupported(ok);
    });

    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const ok = Boolean(data && data.ok);
        setServerAvailable(ok);
        if (ok) {
          fetch('/api/presets')
            .then((r) => (r.ok ? r.json() : null))
            .then((payload) => {
              if (cancelled || !payload || !Array.isArray(payload.presets)) return;
              const serverList: ResizePreset[] = payload.presets.map(
                (p: {
                  id: string;
                  name: string;
                  description?: string;
                  settings: Partial<ProcessSettings>;
                }) => ({
                  id: p.id,
                  name: p.name,
                  category: 'Custom',
                  description: p.description || '',
                  isBuiltIn: false,
                  settings: p.settings,
                }),
              );
              if (serverList.length > 0) {
                setCustomPresets((prev) => {
                  const map = new Map<string, ResizePreset>();
                  for (const item of prev) map.set(item.id, item);
                  for (const item of serverList) map.set(item.id, item);
                  const merged = Array.from(map.values());
                  saveLocalCustomPresets(merged);
                  return merged;
                });
              }
            })
            .catch(() => {
              // Fall back cleanly to local presets
            });
        }
      })
      .catch(() => {
        if (!cancelled) setServerAvailable(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Cleanup all object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.originalObjectUrl);
        if (item.result?.objectUrl) {
          URL.revokeObjectURL(item.result.objectUrl);
        }
      }
    };
  }, []);

  const addBlobAsItem = useCallback(
    async (
      blob: Blob,
      name: string,
      sourceType: ImageItem['sourceType'],
      sourceUrl?: string,
    ): Promise<ImageItem | null> => {
      try {
        const dims = await decodeImageDimensions(blob);
        const objectUrl = URL.createObjectURL(blob);
        const id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const newItem: ImageItem = {
          id,
          name,
          sourceType,
          sourceUrl,
          originalBlob: blob,
          originalObjectUrl: objectUrl,
          originalWidth: dims.width,
          originalHeight: dims.height,
          originalSizeBytes: blob.size,
          originalMimeType: blob.type || 'image/jpeg',
          selected: true,
          status: 'idle',
        };
        return newItem;
      } catch {
        return null;
      }
    },
    [],
  );

  const appendItemsAndFocus = useCallback((newItems: ImageItem[]) => {
    if (newItems.length === 0) return;
    setItems((prev) => {
      const next = [...prev, ...newItems];
      return next;
    });
    const first = newItems[0];
    setActiveId((prevActive) => prevActive || first.id);
    setSettings((prev) => {
      // If first image ever loaded and user is on default 1200x800, sync aspect cleanly
      if (itemsRef.current.length === 0 && prev.resizeMode === 'static' && prev.lockAspectRatio) {
        const ratio = first.originalWidth / Math.max(1, first.originalHeight);
        const targetW = Math.min(first.originalWidth, 1200);
        const targetH = Math.max(1, Math.round(targetW / ratio));
        return { ...prev, width: targetW, height: targetH };
      }
      return prev;
    });
  }, []);

  const handleAddFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) {
        showToast('Please select valid image files (PNG, JPEG, WebP, GIF, BMP, or SVG).');
        return;
      }
      const created: ImageItem[] = [];
      for (const file of files) {
        const item = await addBlobAsItem(file, file.name, 'file');
        if (item) created.push(item);
      }
      appendItemsAndFocus(created);
      if (created.length > 0) {
        setActiveId(created[0].id);
        showToast(`Added ${created.length} image${created.length > 1 ? 's' : ''} to queue.`);
      }
    },
    [addBlobAsItem, appendItemsAndFocus, showToast],
  );

  const handleLoadSingleSample = useCallback(
    async (sampleId: string) => {
      const sample = SAMPLE_ASSETS.find((s) => s.id === sampleId);
      if (!sample) return;
      setIsLoadingSamples(true);
      try {
        const response = await fetch(sample.src);
        if (!response.ok) throw new Error('Failed to load sample asset.');
        const blob = await response.blob();
        const item = await addBlobAsItem(blob, sample.filename, 'sample', sample.src);
        if (item) {
          appendItemsAndFocus([item]);
          setActiveId(item.id);
          showToast(`Loaded ${sample.title}.`);
        }
      } catch {
        showToast('Could not load sample photograph.');
      } finally {
        setIsLoadingSamples(false);
      }
    },
    [addBlobAsItem, appendItemsAndFocus, showToast],
  );

  const handleLoadAllSamples = useCallback(async () => {
    setIsLoadingSamples(true);
    try {
      const created: ImageItem[] = [];
      for (const sample of SAMPLE_ASSETS) {
        const response = await fetch(sample.src);
        if (!response.ok) continue;
        const blob = await response.blob();
        const item = await addBlobAsItem(blob, sample.filename, 'sample', sample.src);
        if (item) created.push(item);
      }
      if (created.length > 0) {
        appendItemsAndFocus(created);
        setActiveId(created[0].id);
        showToast(`Loaded ${created.length} studio sample photographs.`);
      }
    } catch {
      showToast('Could not load studio samples.');
    } finally {
      setIsLoadingSamples(false);
    }
  }, [addBlobAsItem, appendItemsAndFocus, showToast]);

  const handleLoadRemoteUrl = useCallback(
    async (rawUrl: string) => {
      setIsLoadingRemote(true);
      setRemoteError(null);
      try {
        const useServerProxy = runtimePreference !== 'static-only' && serverAvailable;
        let response: Response;

        if (useServerProxy) {
          response = await fetch(`/api/fetch-image?url=${encodeURIComponent(rawUrl)}`);
          if (!response.ok) {
            const errJson = await response.json().catch(() => null);
            throw new Error(errJson?.error || `Server returned HTTP ${response.status}.`);
          }
        } else {
          response = await fetch(rawUrl, { mode: 'cors' });
          if (!response.ok) {
            throw new Error(`Direct fetch returned HTTP ${response.status}.`);
          }
        }

        const blob = await response.blob();
        if (!blob.type.startsWith('image/')) {
          throw new Error('The URL did not return a valid image file.');
        }

        const headerName = response.headers.get('X-Image-Filename');
        let filename = headerName || 'remote_image.jpg';
        if (!headerName) {
          try {
            const parsed = new URL(rawUrl);
            const segs = parsed.pathname.split('/').filter(Boolean);
            if (segs.length > 0) filename = decodeURIComponent(segs[segs.length - 1]);
          } catch {
            // Keep default
          }
        }

        const item = await addBlobAsItem(blob, filename, 'url', rawUrl);
        if (!item) {
          throw new Error('Browser could not decode the downloaded image.');
        }

        appendItemsAndFocus([item]);
        setActiveId(item.id);
        setActiveTab('studio');
        showToast(`Loaded ${filename} from URL.`);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to fetch remote image. Verify the URL allows public access.';
        setRemoteError(msg);
      } finally {
        setIsLoadingRemote(false);
      }
    },
    [addBlobAsItem, appendItemsAndFocus, runtimePreference, serverAvailable, showToast],
  );

  // Parse dynamic URL query params on mount (?mode=...&w=...&h=...&format=...&url=...)
  const queryAppliedRef = useRef(false);
  useEffect(() => {
    if (queryAppliedRef.current) return;
    queryAppliedRef.current = true;
    if (typeof window === 'undefined' || !window.location.search) return;

    const { patch, remoteUrl } = parseSettingsFromQuery(window.location.search);
    if (Object.keys(patch).length > 0) {
      setSettings((prev) => ({ ...prev, ...patch }));
    }
    if (remoteUrl) {
      // Wait briefly for health probe or fetch immediately
      setTimeout(() => {
        handleLoadRemoteUrl(remoteUrl);
      }, 250);
    }
  }, [handleLoadRemoteUrl]);

  const activeItem = useMemo(
    () => items.find((i) => i.id === activeId) ?? null,
    [items, activeId],
  );

  // Live debounced processing for the active inspected image
  useEffect(() => {
    if (!activeId) return;
    const current = itemsRef.current.find((i) => i.id === activeId);
    if (!current) return;

    const runId = ++activeRunCounterRef.current;

    const timer = window.setTimeout(async () => {
      setItems((prev) =>
        prev.map((item) =>
          item.id === activeId ? { ...item, status: 'processing', errorMessage: undefined } : item,
        ),
      );

      try {
        const result = await processImageBlob(
          current.originalBlob,
          current.originalWidth,
          current.originalHeight,
          settings,
        );

        if (runId !== activeRunCounterRef.current) {
          URL.revokeObjectURL(result.objectUrl);
          return;
        }

        setItems((prev) =>
          prev.map((item) => {
            if (item.id !== activeId) return item;
            if (item.result?.objectUrl) {
              URL.revokeObjectURL(item.result.objectUrl);
            }
            return { ...item, status: 'done', result, errorMessage: undefined };
          }),
        );
      } catch (err) {
        if (runId !== activeRunCounterRef.current) return;
        const msg = err instanceof Error ? err.message : 'Failed to process image.';
        setItems((prev) =>
          prev.map((item) =>
            item.id === activeId ? { ...item, status: 'error', errorMessage: msg } : item,
          ),
        );
      }
    }, 110);

    return () => window.clearTimeout(timer);
  }, [activeId, settings]);

  const handleSettingsChange = useCallback((patch: Partial<ProcessSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleItemSelected = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item)),
    );
  }, []);

  const handleSelectAll = useCallback(() => {
    setItems((prev) => prev.map((item) => ({ ...item, selected: true })));
  }, []);

  const handleDeselectAll = useCallback(() => {
    setItems((prev) => prev.map((item) => ({ ...item, selected: false })));
  }, []);

  const handleRemoveItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        URL.revokeObjectURL(target.originalObjectUrl);
        if (target.result?.objectUrl) URL.revokeObjectURL(target.result.objectUrl);
      }
      const next = prev.filter((i) => i.id !== id);
      setActiveId((currActive) => (currActive === id ? (next[0]?.id ?? null) : currActive));
      return next;
    });
  }, []);

  const handleRemoveSelected = useCallback(() => {
    setItems((prev) => {
      const remaining: ImageItem[] = [];
      for (const item of prev) {
        if (item.selected) {
          URL.revokeObjectURL(item.originalObjectUrl);
          if (item.result?.objectUrl) URL.revokeObjectURL(item.result.objectUrl);
        } else {
          remaining.push(item);
        }
      }
      setActiveId((curr) =>
        remaining.some((i) => i.id === curr) ? curr : (remaining[0]?.id ?? null),
      );
      return remaining;
    });
    showToast('Removed selected images from queue.');
  }, [showToast]);

  const processSelectedBatch = useCallback(async (): Promise<ImageItem[]> => {
    const selected = itemsRef.current.filter((i) => i.selected);
    if (selected.length === 0) return [];

    setIsBatchProcessing(true);
    const updatedMap = new Map<string, ImageItem>();

    try {
      for (const item of selected) {
        setItems((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, status: 'processing' } : i)),
        );
        try {
          const res = await processImageBlob(
            item.originalBlob,
            item.originalWidth,
            item.originalHeight,
            settings,
          );
          const updatedItem: ImageItem = {
            ...item,
            status: 'done',
            result: res,
            errorMessage: undefined,
          };
          updatedMap.set(item.id, updatedItem);

          setItems((prev) =>
            prev.map((i) => {
              if (i.id !== item.id) return i;
              if (i.result?.objectUrl) URL.revokeObjectURL(i.result.objectUrl);
              return updatedItem;
            }),
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Failed to convert.';
          setItems((prev) =>
            prev.map((i) => (i.id === item.id ? { ...i, status: 'error', errorMessage: msg } : i)),
          );
        }
      }
      return Array.from(updatedMap.values());
    } finally {
      setIsBatchProcessing(false);
    }
  }, [settings]);

  const handleProcessAllSelectedClick = useCallback(async () => {
    const converted = await processSelectedBatch();
    if (converted.length > 0) {
      showToast(`Converted ${converted.length} selected image${converted.length > 1 ? 's' : ''}.`);
    }
  }, [processSelectedBatch, showToast]);

  const handleDownloadItem = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target || !target.result) return;
      const filename = buildOutputFilename(
        target.name,
        target.result.width,
        target.result.height,
        target.result.format,
        settings.filenameSuffix,
      );
      triggerBlobDownload(target.result.blob, filename);
      showToast(`Downloaded ${filename}`);
    },
    [settings.filenameSuffix, showToast],
  );

  const handleDownloadCurrent = useCallback(() => {
    if (!activeId) return;
    handleDownloadItem(activeId);
  }, [activeId, handleDownloadItem]);

  const handleExportSelected = useCallback(async () => {
    const selected = itemsRef.current.filter((i) => i.selected);
    if (selected.length === 0) return;

    setIsExporting(true);
    try {
      // Ensure every selected item is freshly processed with current settings before exporting
      const processed = await processSelectedBatch();
      if (processed.length === 0) return;

      if (processed.length === 1) {
        const single = processed[0];
        if (!single.result) return;
        const fname = buildOutputFilename(
          single.name,
          single.result.width,
          single.result.height,
          single.result.format,
          settings.filenameSuffix,
        );
        triggerBlobDownload(single.result.blob, fname);
        showToast(`Exported ${fname}`);
      } else {
        await downloadBatchAsZip(processed, settings);
        showToast(`Exported ${processed.length} images as ZIP archive.`);
      }
    } catch {
      showToast('Failed to export selected images.');
    } finally {
      setIsExporting(false);
    }
  }, [processSelectedBatch, settings, showToast]);

  const handleApplyPreset = useCallback(
    (preset: ResizePreset) => {
      setSettings((prev) => ({ ...prev, ...preset.settings }));
      setActiveTab('studio');
      showToast(`Applied "${preset.name}" preset.`);
    },
    [showToast],
  );

  const handleSaveCustomPreset = useCallback(
    async (name: string, description: string) => {
      const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newPreset: ResizePreset = {
        id,
        name,
        category: 'Custom',
        description,
        isBuiltIn: false,
        settings: { ...settings },
      };

      setCustomPresets((prev) => {
        const next = [newPreset, ...prev];
        saveLocalCustomPresets(next);
        return next;
      });

      if (serverAvailable && runtimePreference !== 'static-only') {
        try {
          await fetch('/api/presets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newPreset),
          });
        } catch {
          // Local storage already saved
        }
      }

      showToast(`Saved custom preset "${name}".`);
    },
    [runtimePreference, serverAvailable, settings, showToast],
  );

  const handleDeleteCustomPreset = useCallback(
    async (id: string) => {
      setCustomPresets((prev) => {
        const next = prev.filter((p) => p.id !== id);
        saveLocalCustomPresets(next);
        return next;
      });

      if (serverAvailable && runtimePreference !== 'static-only') {
        try {
          await fetch(`/api/presets/${encodeURIComponent(id)}`, { method: 'DELETE' });
        } catch {
          // Ignore network error
        }
      }

      showToast('Deleted custom preset.');
    },
    [runtimePreference, serverAvailable, showToast],
  );

  const allPresets = useMemo(
    () => [...customPresets, ...BUILT_IN_PRESETS],
    [customPresets],
  );

  const selectedCount = useMemo(
    () => items.filter((item) => item.selected).length,
    [items],
  );

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] flex flex-col bg-[#F4F4F1] dark:bg-[#121213] text-[#161614] dark:text-[#F2F2EE] lg:overflow-hidden pb-16 md:pb-0">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        selectedCount={selectedCount}
        isExporting={isExporting}
        onExportSelected={handleExportSelected}
      />

      {activeTab === 'studio' && (
        <main className="flex-1 lg:min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
          {/* Desktop Left Queue Rail (always visible on lg+, toggled on mobile below preview) */}
          <div className="hidden lg:flex lg:min-h-0">
            <ImageQueueRail
              items={items}
              activeId={activeId}
              onSelectActive={setActiveId}
              onToggleItemSelected={handleToggleItemSelected}
              onSelectAll={handleSelectAll}
              onDeselectAll={handleDeselectAll}
              onRemoveItem={handleRemoveItem}
              onAddFiles={handleAddFiles}
              onLoadSamples={handleLoadAllSamples}
              isLoadingSamples={isLoadingSamples}
            />
          </div>

          {/* Center Preview Stage (always first on mobile so image/dropzone is front and center) */}
          <CompareViewport
            activeItem={activeItem}
            targetFormat={settings.format}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onAddFiles={handleAddFiles}
            onLoadSamples={handleLoadAllSamples}
            onLoadSingleSample={handleLoadSingleSample}
            onOpenUrlTab={() => setActiveTab('url')}
            isLoadingSamples={isLoadingSamples}
          />

          {/* Mobile Quick Horizontal Thumbnail Filmstrip when 2+ images are loaded */}
          {items.length > 1 && (
            <div className="lg:hidden bg-[#FFFFFF] dark:bg-[#1B1B1D] border-t border-[#DCDCD6] dark:border-[#2E2E33] px-3 py-2 flex items-center gap-2 overflow-x-auto">
              {items.map((item) => {
                const isActive = item.id === activeId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={`shrink-0 flex items-center gap-2 pr-2.5 pl-1 py-1 rounded-md border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#F0F4FF] dark:bg-[#1E2638] border-[#1D4ED8] dark:border-[#3B82F6]'
                        : 'bg-[#F4F4F1] dark:bg-[#242427] border-[#DCDCD6] dark:border-[#34343A]'
                    }`}
                  >
                    <img
                      src={item.originalObjectUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded object-cover shrink-0"
                    />
                    <span className="text-xs font-medium text-[#161614] dark:text-[#F2F2EE] max-w-[96px] truncate">
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mobile Studio Pane Switcher (Resize & Format vs Images Queue) */}
          <div className="lg:hidden bg-[#ECECE7] dark:bg-[#18181A] border-t border-[#DCDCD6] dark:border-[#2E2E33] p-2">
            <div
              role="group"
              aria-label="Mobile studio panels"
              className="grid grid-cols-2 p-0.5 rounded-md bg-[#E2E2DC] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A]"
            >
              <button
                type="button"
                onClick={() => setMobileStudioPane('controls')}
                className={`min-h-[42px] text-xs font-semibold rounded transition-colors cursor-pointer ${
                  mobileStudioPane === 'controls'
                    ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE] border border-[#DCDCD6] dark:border-[#3A3A40]'
                    : 'text-[#575752] dark:text-[#A1A19A] border border-transparent'
                }`}
              >
                Resize & Format
              </button>
              <button
                type="button"
                onClick={() => setMobileStudioPane('queue')}
                className={`min-h-[42px] text-xs font-semibold rounded transition-colors cursor-pointer tabular-nums ${
                  mobileStudioPane === 'queue'
                    ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE] border border-[#DCDCD6] dark:border-[#3A3A40]'
                    : 'text-[#575752] dark:text-[#A1A19A] border border-transparent'
                }`}
              >
                Images ({items.length})
              </button>
            </div>
          </div>

          {/* Mobile Queue Panel (shown on < lg when 'queue' pane active) */}
          {mobileStudioPane === 'queue' && (
            <div className="lg:hidden">
              <ImageQueueRail
                items={items}
                activeId={activeId}
                onSelectActive={(id) => {
                  setActiveId(id);
                  setMobileStudioPane('controls');
                }}
                onToggleItemSelected={handleToggleItemSelected}
                onSelectAll={handleSelectAll}
                onDeselectAll={handleDeselectAll}
                onRemoveItem={handleRemoveItem}
                onAddFiles={handleAddFiles}
                onLoadSamples={handleLoadAllSamples}
                isLoadingSamples={isLoadingSamples}
              />
            </div>
          )}

          {/* Inspector Panel (always visible on lg+, shown on < lg when 'controls' pane active) */}
          <div className={`${mobileStudioPane === 'controls' ? 'flex' : 'hidden'} lg:flex lg:min-h-0`}>
            <InspectorPanel
              settings={settings}
              onChange={handleSettingsChange}
              activeItem={activeItem}
              selectedCount={selectedCount}
              avifSupported={avifSupported}
              onDownloadCurrent={handleDownloadCurrent}
              onProcessAllSelected={handleProcessAllSelectedClick}
              isBatchProcessing={isBatchProcessing}
            />
          </div>
        </main>
      )}

      {activeTab === 'batch' && (
        <BatchQueueView
          items={items}
          onToggleItemSelected={handleToggleItemSelected}
          onSelectAll={handleSelectAll}
          onDeselectAll={handleDeselectAll}
          onInspectItem={(id) => {
            setActiveId(id);
            setActiveTab('studio');
            setMobileStudioPane('controls');
          }}
          onDownloadItem={handleDownloadItem}
          onRemoveItem={handleRemoveItem}
          onRemoveSelected={handleRemoveSelected}
          onAddFiles={handleAddFiles}
          onLoadSamples={handleLoadAllSamples}
          onProcessAllSelected={handleProcessAllSelectedClick}
          onExportSelected={handleExportSelected}
          isBatchProcessing={isBatchProcessing}
          isExporting={isExporting}
        />
      )}

      {activeTab === 'presets' && (
        <PresetsView
          presets={allPresets}
          currentSettings={settings}
          onApplyPreset={handleApplyPreset}
          onSaveCustomPreset={handleSaveCustomPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          serverAvailable={serverAvailable && runtimePreference !== 'static-only'}
        />
      )}

      {activeTab === 'url' && (
        <DynamicUrlView
          settings={settings}
          runtimePreference={runtimePreference}
          onChangeRuntimePreference={setRuntimePreference}
          serverAvailable={serverAvailable}
          onLoadRemoteUrl={handleLoadRemoteUrl}
          isLoadingRemote={isLoadingRemote}
          remoteError={remoteError}
        />
      )}

      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        queueCount={items.length}
      />

      {/* Solid high-contrast toast notification (clears mobile bottom nav cleanly, zero glassmorphism) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 md:bottom-4 left-4 right-4 md:left-auto md:right-4 z-50 px-4 py-2.5 rounded-md bg-[#161614] dark:bg-[#F2F2EE] text-[#FFFFFF] dark:text-[#121213] border border-[#2E2E33] dark:border-[#DCDCD6] text-xs font-medium shadow-md text-center md:text-left"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
