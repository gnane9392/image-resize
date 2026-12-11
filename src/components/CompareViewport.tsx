import { useRef, useState, useCallback, type DragEvent, type PointerEvent } from 'react';
import {
  Grid2x2,
  Moon,
  MoveHorizontal,
  Sun,
  Upload,
  Link2,
  ArrowRight,
  FolderOpen,
} from 'lucide-react';
import { formatBytes, formatMimeShort } from '../lib/imageEngine';
import { SAMPLE_ASSETS } from '../lib/presets';
import type { ImageItem, OutputFormat } from '../lib/types';

type PreviewMode = 'split' | 'output' | 'original';
type ZoomMode = 'fit' | '100' | '200';

interface CompareViewportProps {
  activeItem: ImageItem | null;
  targetFormat: OutputFormat;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onAddFiles: (files: FileList | File[]) => void;
  onLoadSamples: () => void;
  onLoadSingleSample: (sampleId: string) => void;
  onOpenUrlTab: () => void;
  isLoadingSamples: boolean;
}

export function CompareViewport({
  activeItem,
  targetFormat,
  darkMode,
  onToggleDarkMode,
  onAddFiles,
  onLoadSamples,
  onLoadSingleSample,
  onOpenUrlTab,
  isLoadingSamples,
}: CompareViewportProps) {
  const [previewMode, setPreviewMode] = useState<PreviewMode>('split');
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit');
  const [showCheckerboard, setShowCheckerboard] = useState(true);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});

  const compareBoxRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draggingSliderRef = useRef(false);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const box = compareBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(2, Math.min(98, pct)));
  }, []);

  const handleSliderPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    draggingSliderRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handleSliderPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingSliderRef.current) return;
    updateSplitFromClientX(e.clientX);
  };

  const handleSliderPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingSliderRef.current) return;
    draggingSliderRef.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDraggingFile(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        onAddFiles(e.dataTransfer.files);
      }
    },
    [onAddFiles],
  );

  const res = activeItem?.result;
  const savingsBytes = activeItem && res ? activeItem.originalSizeBytes - res.sizeBytes : 0;
  const savingsPct =
    activeItem && res
      ? ((activeItem.originalSizeBytes - res.sizeBytes) / Math.max(1, activeItem.originalSizeBytes)) * 100
      : 0;

  return (
    <section
      aria-label="Image preview stage"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
      }}
      onDrop={handleDrop}
      className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#F4F4F1] dark:bg-[#121213]"
    >
      {/* Solid Workspace Toolbar */}
      <div className="shrink-0 bg-[#FFFFFF] dark:bg-[#1B1B1D] border-b border-[#DCDCD6] dark:border-[#2E2E33] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        {/* Left: Preview Mode + Zoom */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <div
            role="group"
            aria-label="Preview mode"
            className="inline-flex items-center p-0.5 rounded-md bg-[#ECECE7] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A]"
          >
            {(
              [
                { id: 'split', label: 'Split' },
                { id: 'output', label: 'Converted' },
                { id: 'original', label: 'Original' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPreviewMode(opt.id)}
                className={`px-2.5 py-1.5 lg:py-1 min-h-[36px] lg:min-h-0 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  previewMode === opt.id
                    ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE] border border-[#DCDCD6] dark:border-[#3A3A40]'
                    : 'text-[#575752] dark:text-[#A1A19A] hover:text-[#161614] dark:hover:text-[#F2F2EE] border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Zoom level"
            className="inline-flex items-center p-0.5 rounded-md bg-[#ECECE7] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A]"
          >
            {(
              [
                { id: 'fit', label: 'Fit' },
                { id: '100', label: '100%' },
                { id: '200', label: '200%' },
              ] as const
            ).map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => setZoomMode(z.id)}
                className={`px-2 py-1.5 lg:py-1 min-h-[36px] lg:min-h-0 font-mono text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap cursor-pointer tabular-nums ${
                  zoomMode === z.id
                    ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE] border border-[#DCDCD6] dark:border-[#3A3A40]'
                    : 'text-[#575752] dark:text-[#A1A19A] hover:text-[#161614] dark:hover:text-[#F2F2EE] border border-transparent'
                }`}
              >
                {z.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Checkerboard toggle + Theme switch */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCheckerboard((v) => !v)}
            title="Toggle transparency grid"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] lg:min-h-0 text-xs font-medium rounded-md border transition-colors duration-150 whitespace-nowrap cursor-pointer ${
              showCheckerboard
                ? 'bg-[#161614] text-white border-[#161614] dark:bg-[#F2F2EE] dark:text-[#121213] dark:border-[#F2F2EE]'
                : 'bg-[#FFFFFF] dark:bg-[#1B1B1D] text-[#575752] dark:text-[#A1A19A] border-[#DCDCD6] dark:border-[#34343A] hover:text-[#161614] dark:hover:text-[#F2F2EE]'
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Switch to light studio theme' : 'Switch to dark studio theme'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] lg:min-h-0 text-xs font-medium rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#FFFFFF] dark:bg-[#1B1B1D] text-[#575752] dark:text-[#A1A19A] hover:text-[#161614] dark:hover:text-[#F2F2EE] transition-colors duration-150 whitespace-nowrap cursor-pointer"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </div>

      {/* Live Inline Metrics Strip (Zero-Pill unboxed tabular metadata) */}
      {activeItem && (
        <div className="shrink-0 bg-[#ECECE7] dark:bg-[#18181A] border-b border-[#DCDCD6] dark:border-[#2E2E33] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-xs">
          <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-[#575752] dark:text-[#A1A19A] tabular-nums flex-wrap">
            <span className="font-sans font-medium text-[#161614] dark:text-[#F2F2EE]">Original</span>
            <span>
              {activeItem.originalWidth}×{activeItem.originalHeight} px
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatBytes(activeItem.originalSizeBytes)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatMimeShort(activeItem.originalMimeType)}</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 font-mono tabular-nums flex-wrap">
            <ArrowRight className="w-3.5 h-3.5 text-[#787872] shrink-0" />
            <span className="font-sans font-medium text-[#161614] dark:text-[#F2F2EE]">Output</span>
            {res ? (
              <>
                <span className="text-[#161614] dark:text-[#F2F2EE] font-medium">
                  {res.width}×{res.height} px
                </span>
                <span aria-hidden="true" className="text-[#787872]">
                  ·
                </span>
                <span className="text-[#161614] dark:text-[#F2F2EE] font-medium">
                  {formatBytes(res.sizeBytes)}
                </span>
                <span aria-hidden="true" className="text-[#787872]">
                  ·
                </span>
                <span className="text-[#575752] dark:text-[#A1A19A]">
                  {formatMimeShort(res.format)}
                </span>
                <span aria-hidden="true" className="text-[#787872]">
                  ·
                </span>
                <span
                  className={`font-semibold ${
                    savingsBytes >= 0
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : 'text-[#B45309] dark:text-[#FBBF24]'
                  }`}
                >
                  {savingsBytes >= 0
                    ? `-${savingsPct.toFixed(1)}% saved (${formatBytes(savingsBytes)})`
                    : `+${Math.abs(savingsPct).toFixed(1)}% larger`}
                </span>
              </>
            ) : (
              <span className="text-[#62625C] dark:text-[#A1A19A]">Calculating...</span>
            )}
          </div>
        </div>
      )}

      {/* Main Viewport Canvas */}
      <div className="flex-1 min-h-[260px] lg:min-h-[380px] overflow-auto p-4 sm:p-6 flex items-center justify-center relative">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onAddFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        {!activeItem ? (
          /* Empty State: Clean architectural onboarding + direct dropzone + 3 sample studio photographs */
          <div className="w-full max-w-3xl space-y-6">
            <div
              className={`bg-[#FFFFFF] dark:bg-[#1B1B1D] border-2 border-dashed rounded-lg p-8 sm:p-10 text-center transition-colors duration-150 ${
                isDraggingFile
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] dark:bg-[#1E2638]'
                  : 'border-[#CFCFC8] dark:border-[#34343A]'
              }`}
            >
              <div className="w-12 h-12 mx-auto mb-4 rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] flex items-center justify-center text-[#1D4ED8] dark:text-[#60A5FA]">
                <Upload className="w-5 h-5" />
              </div>

              <h1 className="font-display text-2xl font-bold tracking-tight text-[#161614] dark:text-[#F2F2EE]">
                Resize, convert, and reduce images with pixel accuracy
              </h1>
              <p className="mt-2 text-sm text-[#575752] dark:text-[#A1A19A] max-w-xl mx-auto leading-relaxed">
                Drop one or more images here to resize by exact pixels or dynamic percentage, convert
                between WebP, JPEG, PNG, BMP, and ICO, or compress to an exact target KB size.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-colors duration-150 cursor-pointer whitespace-nowrap"
                >
                  <FolderOpen className="w-4 h-4" />
                  <span>Select Images</span>
                </button>

                <button
                  type="button"
                  onClick={onLoadSamples}
                  disabled={isLoadingSamples}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md bg-[#FFFFFF] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#3A3A40] text-[#161614] dark:text-[#F2F2EE] hover:bg-[#F4F4F1] dark:hover:bg-[#2E2E33] transition-colors duration-150 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <span>{isLoadingSamples ? 'Loading Samples...' : 'Load 3 Studio Samples'}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenUrlTab}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md bg-[#FFFFFF] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#3A3A40] text-[#575752] dark:text-[#B5B5AE] hover:text-[#161614] dark:hover:text-[#F2F2EE] hover:bg-[#F4F4F1] dark:hover:bg-[#2E2E33] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                >
                  <Link2 className="w-4 h-4" />
                  <span>Load from URL</span>
                </button>
              </div>

              <p className="mt-5 text-xs text-[#62625C] dark:text-[#8E8E93]">
                Static browser engine works offline with zero uploads · Dynamic URL mode fetches remote assets on demand
              </p>
            </div>

            {/* Instant single-click sample picker strip */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#161614] dark:text-[#F2F2EE]">
                  Or inspect a studio test photograph
                </h2>
                <span className="text-xs text-[#62625C] dark:text-[#A1A19A]">
                  Click any frame to open immediately
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {SAMPLE_ASSETS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onLoadSingleSample(sample.id)}
                    className="group text-left bg-[#FFFFFF] dark:bg-[#1B1B1D] border border-[#DCDCD6] dark:border-[#2E2E33] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] rounded-md overflow-hidden transition-colors duration-150 cursor-pointer"
                  >
                    <div className="aspect-[4/3] w-full bg-[#ECECE7] dark:bg-[#242427] overflow-hidden">
                      {!failedThumbs[sample.id] ? (
                        <img
                          src={sample.src}
                          alt={sample.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedThumbs((prev) => ({ ...prev, [sample.id]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-[#62625C] dark:text-[#A1A19A] p-4">
                          {sample.title}
                        </div>
                      )}
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="text-xs font-semibold text-[#161614] dark:text-[#F2F2EE] truncate">
                        {sample.title}
                      </p>
                      <p className="text-[11px] text-[#62625C] dark:text-[#A1A19A] font-mono">
                        {sample.aspectLabel} · JPG
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Image Interactive Comparison Stage */
          <div className="flex flex-col items-center justify-center w-full h-full">
            <div
              ref={compareBoxRef}
              onPointerDown={previewMode === 'split' ? handleSliderPointerDown : undefined}
              onPointerMove={previewMode === 'split' ? handleSliderPointerMove : undefined}
              onPointerUp={previewMode === 'split' ? handleSliderPointerUp : undefined}
              style={
                zoomMode === 'fit'
                  ? undefined
                  : {
                      width:
                        res && previewMode !== 'original'
                          ? `${res.width * (zoomMode === '200' ? 2 : 1)}px`
                          : `${activeItem.originalWidth * (zoomMode === '200' ? 2 : 1)}px`,
                    }
              }
              className={`relative select-none border border-[#CFCFC8] dark:border-[#34343A] overflow-hidden ${
                showCheckerboard
                  ? 'checkerboard-surface'
                  : 'bg-[#FFFFFF] dark:bg-[#1B1B1D]'
              } ${
                zoomMode === 'fit' ? 'max-w-full max-h-[42vh] sm:max-h-[52vh] lg:max-h-[68vh]' : 'shrink-0'
              } ${previewMode === 'split' ? 'cursor-ew-resize touch-none' : ''}`}
            >
              {/* Base Layer: Converted output (or Original if output-only isn't ready / original mode) */}
              <img
                src={
                  previewMode === 'original'
                    ? activeItem.originalObjectUrl
                    : res?.objectUrl || activeItem.originalObjectUrl
                }
                alt={
                  previewMode === 'original'
                    ? `Original ${activeItem.name}`
                    : `Converted ${activeItem.name}`
                }
                referrerPolicy="no-referrer"
                draggable={false}
                className={`block ${
                  zoomMode === 'fit'
                    ? 'max-w-full max-h-[42vh] sm:max-h-[52vh] lg:max-h-[68vh] w-auto h-auto'
                    : 'w-full h-auto'
                }`}
              />

              {/* Split Curtain Overlay: Original clipped to left side */}
              {previewMode === 'split' && res && (
                <>
                  <div
                    className="absolute inset-0 overflow-hidden pointer-events-none"
                    style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                  >
                    <img
                      src={activeItem.originalObjectUrl}
                      alt={`Original ${activeItem.name}`}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-fill block"
                    />
                  </div>

                  {/* Solid Crisp Vertical Divider Line + Handle (No Glassmorphism) */}
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-0.5 bg-[#1D4ED8] dark:bg-[#3B82F6] pointer-events-none"
                    style={{ left: `${splitPercent}%`, transform: 'translateX(-50%)' }}
                  >
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-md bg-[#1D4ED8] dark:bg-[#2563EB] text-white border-2 border-[#FFFFFF] dark:border-[#1B1B1D] flex items-center justify-center">
                      <MoveHorizontal className="w-4 h-4" />
                    </div>
                  </div>
                </>
              )}

              {/* Solid Opaque Corner Labels (High Contrast, Zero Blur) */}
              {previewMode === 'split' ? (
                <>
                  <div className="absolute top-3 left-3 px-2 py-1 rounded bg-[#161614] text-[#FFFFFF] text-[11px] font-mono font-medium pointer-events-none">
                    Original · {formatBytes(activeItem.originalSizeBytes)}
                  </div>
                  <div className="absolute top-3 right-3 px-2 py-1 rounded bg-[#1D4ED8] text-[#FFFFFF] text-[11px] font-mono font-medium pointer-events-none">
                    {formatMimeShort(res?.format || targetFormat)} ·{' '}
                    {res ? formatBytes(res.sizeBytes) : '...'}
                  </div>
                </>
              ) : (
                <div className="absolute top-3 left-3 px-2 py-1 rounded bg-[#161614] text-[#FFFFFF] text-[11px] font-mono font-medium pointer-events-none">
                  {previewMode === 'original'
                    ? `Original · ${activeItem.originalWidth}×${activeItem.originalHeight} px`
                    : `Output · ${res ? `${res.width}×${res.height} px · ${formatMimeShort(res.format)}` : 'Processing'}`}
                </div>
              )}
            </div>

            {previewMode === 'split' && (
              <div className="mt-3 flex items-center gap-3 w-full max-w-md">
                <span className="text-[11px] font-mono text-[#62625C] dark:text-[#A1A19A] whitespace-nowrap">
                  Original
                </span>
                <input
                  type="range"
                  aria-label="Before and after comparison position"
                  min={2}
                  max={98}
                  value={Math.round(splitPercent)}
                  onChange={(e) => setSplitPercent(Number(e.target.value))}
                  className="studio-slider flex-1"
                />
                <span className="text-[11px] font-mono text-[#62625C] dark:text-[#A1A19A] whitespace-nowrap">
                  Converted
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
