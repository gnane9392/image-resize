import {
  ArrowLeftRight,
  Download,
  Lock,
  Unlock,
  Layers,
  AlertTriangle,
  Check,
} from 'lucide-react';
import {
  FORMAT_CATALOG,
  formatBytes,
  getFormatMeta,
} from '../lib/imageEngine';
import { QUICK_PIXEL_PRESETS } from '../lib/presets';
import type { ImageItem, OutputFormat, ProcessSettings } from '../lib/types';

interface InspectorPanelProps {
  settings: ProcessSettings;
  onChange: (patch: Partial<ProcessSettings>) => void;
  activeItem: ImageItem | null;
  selectedCount: number;
  avifSupported: boolean;
  onDownloadCurrent: () => void;
  onProcessAllSelected: () => void;
  isBatchProcessing: boolean;
}

const TARGET_KB_SHORTCUTS = [50, 100, 200, 500, 1024];
const SCALE_PERCENT_SHORTCUTS = [25, 50, 75, 100, 150];

export function InspectorPanel({
  settings,
  onChange,
  activeItem,
  selectedCount,
  avifSupported,
  onDownloadCurrent,
  onProcessAllSelected,
  isBatchProcessing,
}: InspectorPanelProps) {
  const formatMeta = getFormatMeta(settings.format);
  const availableFormats = FORMAT_CATALOG.filter(
    (f) => f.mime !== 'image/avif' || avifSupported,
  );

  const aspectRatio = activeItem
    ? activeItem.originalWidth / Math.max(1, activeItem.originalHeight)
    : settings.width / Math.max(1, settings.height);

  const handleWidthChange = (raw: string) => {
    const val = Math.max(1, Math.min(8192, Math.round(Number(raw) || 0)));
    if (settings.lockAspectRatio && aspectRatio > 0) {
      const linkedH = Math.max(1, Math.min(8192, Math.round(val / aspectRatio)));
      onChange({ width: val, height: linkedH });
    } else {
      onChange({ width: val });
    }
  };

  const handleHeightChange = (raw: string) => {
    const val = Math.max(1, Math.min(8192, Math.round(Number(raw) || 0)));
    if (settings.lockAspectRatio && aspectRatio > 0) {
      const linkedW = Math.max(1, Math.min(8192, Math.round(val * aspectRatio)));
      onChange({ height: val, width: linkedW });
    } else {
      onChange({ height: val });
    }
  };

  const handleSwapDimensions = () => {
    onChange({ width: settings.height, height: settings.width });
  };

  const handleResetToNativePixels = () => {
    if (!activeItem) return;
    onChange({
      width: activeItem.originalWidth,
      height: activeItem.originalHeight,
    });
  };

  const res = activeItem?.result;
  const savedBytes = activeItem && res ? activeItem.originalSizeBytes - res.sizeBytes : 0;
  const savedPct =
    activeItem && res
      ? ((activeItem.originalSizeBytes - res.sizeBytes) /
          Math.max(1, activeItem.originalSizeBytes)) *
        100
      : 0;

  return (
    <aside
      aria-label="Resize and conversion controls"
      className="w-full lg:w-[348px] shrink-0 bg-[#FFFFFF] dark:bg-[#1B1B1D] border-t lg:border-t-0 lg:border-l border-[#DCDCD6] dark:border-[#2E2E33] flex flex-col lg:min-h-0"
    >
      <div className="lg:flex-1 lg:overflow-y-auto divide-y divide-[#ECECE7] dark:divide-[#27272B]">
        {/* Section 1: Static vs Dynamic Resize Mode */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xs font-semibold text-[#161614] dark:text-[#F2F2EE]">
              Resize Mode
            </h2>
            {activeItem && settings.resizeMode === 'static' && (
              <button
                type="button"
                onClick={handleResetToNativePixels}
                className="text-xs lg:text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline cursor-pointer py-1"
              >
                Use Native ({activeItem.originalWidth}×{activeItem.originalHeight})
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Static or dynamic resize mode"
            className="grid grid-cols-2 p-0.5 rounded-md bg-[#ECECE7] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A]"
          >
            <button
              type="button"
              onClick={() => onChange({ resizeMode: 'static' })}
              className={`py-2 lg:py-1.5 min-h-[42px] lg:min-h-0 px-3 text-xs font-semibold rounded transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                settings.resizeMode === 'static'
                  ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE] border border-[#DCDCD6] dark:border-[#3A3A40]'
                  : 'text-[#575752] dark:text-[#A1A19A] hover:text-[#161614] dark:hover:text-[#F2F2EE] border border-transparent'
              }`}
            >
              Static (Exact px)
            </button>
            <button
              type="button"
              onClick={() => onChange({ resizeMode: 'dynamic' })}
              className={`py-2 lg:py-1.5 min-h-[42px] lg:min-h-0 px-3 text-xs font-semibold rounded transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                settings.resizeMode === 'dynamic'
                  ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE] border border-[#DCDCD6] dark:border-[#3A3A40]'
                  : 'text-[#575752] dark:text-[#A1A19A] hover:text-[#161614] dark:hover:text-[#F2F2EE] border border-transparent'
              }`}
            >
              Dynamic (Adaptive)
            </button>
          </div>

          {settings.resizeMode === 'static' ? (
            <div className="space-y-3 pt-1">
              {/* Exact Pixel Width x Height Controls */}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label
                    htmlFor="input-pixel-width"
                    className="block text-[11px] font-medium text-[#575752] dark:text-[#A1A19A] mb-1"
                  >
                    Width (px)
                  </label>
                  <input
                    id="input-pixel-width"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={8192}
                    value={settings.width}
                    onChange={(e) => handleWidthChange(e.target.value)}
                    className="w-full px-2.5 py-2 min-h-[44px] lg:min-h-0 font-mono text-base lg:text-sm tabular-nums rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onChange({ lockAspectRatio: !settings.lockAspectRatio })}
                  title={settings.lockAspectRatio ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
                  className={`h-[44px] w-[44px] lg:h-[38px] lg:w-[36px] shrink-0 rounded-md border flex items-center justify-center transition-colors duration-150 cursor-pointer ${
                    settings.lockAspectRatio
                      ? 'bg-[#161614] dark:bg-[#F2F2EE] text-white dark:text-[#121213] border-[#161614] dark:border-[#F2F2EE]'
                      : 'bg-[#F4F4F1] dark:bg-[#242427] text-[#575752] dark:text-[#A1A19A] border-[#DCDCD6] dark:border-[#34343A]'
                  }`}
                >
                  {settings.lockAspectRatio ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5" />
                  )}
                </button>

                <div className="flex-1">
                  <label
                    htmlFor="input-pixel-height"
                    className="block text-[11px] font-medium text-[#575752] dark:text-[#A1A19A] mb-1"
                  >
                    Height (px)
                  </label>
                  <input
                    id="input-pixel-height"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={8192}
                    value={settings.height}
                    onChange={(e) => handleHeightChange(e.target.value)}
                    className="w-full px-2.5 py-2 min-h-[44px] lg:min-h-0 font-mono text-base lg:text-sm tabular-nums rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSwapDimensions}
                  title="Swap width and height"
                  className="h-[44px] w-[44px] lg:h-[38px] lg:w-[36px] shrink-0 rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#F4F4F1] dark:bg-[#242427] text-[#575752] dark:text-[#A1A19A] hover:text-[#161614] dark:hover:text-[#F2F2EE] flex items-center justify-center cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Fit Mode Selector */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[#575752] dark:text-[#A1A19A]">
                  Fit Behavior
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'contain', label: 'Contain' },
                      { id: 'cover', label: 'Cover Crop' },
                      { id: 'exact', label: 'Stretch' },
                    ] as const
                  ).map((fit) => (
                    <button
                      key={fit.id}
                      type="button"
                      onClick={() => onChange({ fitMode: fit.id })}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                        settings.fitMode === fit.id
                          ? 'bg-[#161614] dark:bg-[#F2F2EE] text-white dark:text-[#121213] border-[#161614] dark:border-[#F2F2EE]'
                          : 'bg-[#FFFFFF] dark:bg-[#242427] text-[#575752] dark:text-[#A1A19A] border-[#DCDCD6] dark:border-[#34343A] hover:text-[#161614] dark:hover:text-[#F2F2EE]'
                      }`}
                    >
                      {fit.label}
                    </button>
                  ))}
                </div>
              </div>

              {settings.fitMode === 'contain' && (
                <label className="flex items-center gap-2 text-xs text-[#575752] dark:text-[#A1A19A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.padBackground}
                    onChange={(e) => onChange({ padBackground: e.target.checked })}
                    className="rounded border-[#CFCFC8] accent-[#1D4ED8]"
                  />
                  <span>Pad canvas to exact {settings.width}×{settings.height} px with matte color</span>
                </label>
              )}

              {/* Quick Pixel Presets */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[#575752] dark:text-[#A1A19A]">
                  Quick Pixel Dimensions
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {QUICK_PIXEL_PRESETS.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() =>
                        onChange({
                          width: qp.width,
                          height: qp.height,
                          lockAspectRatio: false,
                        })
                      }
                      className="py-1.5 px-2 font-mono text-[11px] tabular-nums rounded border border-[#DCDCD6] dark:border-[#34343A] bg-[#F4F4F1] dark:bg-[#242427] text-[#161614] dark:text-[#E4E4DF] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Dynamic Adaptive Resize Mode */
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onChange({ dynamicStrategy: 'percentage' })}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                    settings.dynamicStrategy === 'percentage'
                      ? 'bg-[#161614] dark:bg-[#F2F2EE] text-white dark:text-[#121213] border-[#161614] dark:border-[#F2F2EE]'
                      : 'bg-[#FFFFFF] dark:bg-[#242427] text-[#575752] dark:text-[#A1A19A] border-[#DCDCD6] dark:border-[#34343A]'
                  }`}
                >
                  Scale Percentage
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ dynamicStrategy: 'max-bounds' })}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                    settings.dynamicStrategy === 'max-bounds'
                      ? 'bg-[#161614] dark:bg-[#F2F2EE] text-white dark:text-[#121213] border-[#161614] dark:border-[#F2F2EE]'
                      : 'bg-[#FFFFFF] dark:bg-[#242427] text-[#575752] dark:text-[#A1A19A] border-[#DCDCD6] dark:border-[#34343A]'
                  }`}
                >
                  Max Bounds (px)
                </button>
              </div>

              {settings.dynamicStrategy === 'percentage' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#575752] dark:text-[#A1A19A]">Scale Factor</span>
                    <span className="font-mono font-semibold text-[#161614] dark:text-[#F2F2EE] tabular-nums">
                      {settings.scalePercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Scale percentage"
                    min={10}
                    max={200}
                    step={5}
                    value={settings.scalePercent}
                    onChange={(e) => onChange({ scalePercent: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                  <div className="grid grid-cols-5 gap-1">
                    {SCALE_PERCENT_SHORTCUTS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => onChange({ scalePercent: pct })}
                        className={`py-1 font-mono text-[11px] tabular-nums rounded border cursor-pointer ${
                          settings.scalePercent === pct
                            ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                            : 'bg-[#F4F4F1] dark:bg-[#242427] text-[#161614] dark:text-[#E4E4DF] border-[#DCDCD6] dark:border-[#34343A]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="input-max-width"
                        className="block text-[11px] font-medium text-[#575752] dark:text-[#A1A19A] mb-1"
                      >
                        Max Width (px)
                      </label>
                      <input
                        id="input-max-width"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={8192}
                        value={settings.maxWidth}
                        onChange={(e) =>
                          onChange({ maxWidth: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full px-2.5 py-2 min-h-[44px] lg:min-h-0 font-mono text-base lg:text-sm tabular-nums rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="input-max-height"
                        className="block text-[11px] font-medium text-[#575752] dark:text-[#A1A19A] mb-1"
                      >
                        Max Height (px)
                      </label>
                      <input
                        id="input-max-height"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={8192}
                        value={settings.maxHeight}
                        onChange={(e) =>
                          onChange({ maxHeight: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-full px-2.5 py-2 min-h-[44px] lg:min-h-0 font-mono text-base lg:text-sm tabular-nums rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#575752] dark:text-[#A1A19A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.allowUpscale}
                      onChange={(e) => onChange({ allowUpscale: e.target.checked })}
                      className="rounded border-[#CFCFC8] accent-[#1D4ED8]"
                    />
                    <span>Allow enlarging smaller images up to bounds</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Pixel Resampling Mode */}
          <div className="pt-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#575752] dark:text-[#A1A19A]">
              Pixel Resampling
            </span>
            <div className="inline-flex p-0.5 rounded bg-[#ECECE7] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A]">
              <button
                type="button"
                onClick={() => onChange({ resampling: 'smooth' })}
                className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                  settings.resampling === 'smooth'
                    ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE]'
                    : 'text-[#575752] dark:text-[#A1A19A]'
                }`}
              >
                Smooth
              </button>
              <button
                type="button"
                onClick={() => onChange({ resampling: 'pixelated' })}
                className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                  settings.resampling === 'pixelated'
                    ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE]'
                    : 'text-[#575752] dark:text-[#A1A19A]'
                }`}
              >
                Crisp Pixels
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: Format Conversion */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xs font-semibold text-[#161614] dark:text-[#F2F2EE]">
              Output Format
            </h2>
            <span className="font-mono text-[11px] text-[#62625C] dark:text-[#A1A19A]">
              .{formatMeta.extension}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {availableFormats.map((fmt) => {
              const selected = settings.format === fmt.mime;
              return (
                <button
                  key={fmt.mime}
                  type="button"
                  onClick={() => onChange({ format: fmt.mime as OutputFormat })}
                  className={`py-2.5 lg:py-2 min-h-[44px] lg:min-h-0 px-2.5 text-xs font-semibold rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-[#1D4ED8] dark:bg-[#2563EB] text-white border-[#1D4ED8] dark:border-[#2563EB]'
                      : 'bg-[#F4F4F1] dark:bg-[#242427] text-[#161614] dark:text-[#E4E4DF] border-[#DCDCD6] dark:border-[#34343A] hover:border-[#1D4ED8] dark:hover:border-[#3B82F6]'
                  }`}
                >
                  {fmt.label}
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-[#62625C] dark:text-[#A1A19A] leading-relaxed">
            {formatMeta.description}
          </p>

          {(!formatMeta.supportsAlpha || settings.padBackground) && (
            <div className="flex items-center justify-between pt-1">
              <label
                htmlFor="input-matte-color"
                className="text-xs text-[#575752] dark:text-[#A1A19A]"
              >
                Matte Background Fill
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="input-matte-color"
                  type="color"
                  value={settings.matteColor}
                  onChange={(e) => onChange({ matteColor: e.target.value })}
                  className="w-7 h-7 rounded border border-[#DCDCD6] dark:border-[#34343A] bg-transparent cursor-pointer"
                />
                <span className="font-mono text-xs text-[#161614] dark:text-[#E4E4DF] uppercase">
                  {settings.matteColor}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Section 3: File Size Reduction & Compression */}
        <div className="p-4 space-y-3">
          <h2 className="font-display text-xs font-semibold text-[#161614] dark:text-[#F2F2EE]">
            Size Reduction & Compression
          </h2>

          <div
            role="group"
            aria-label="Compression mode"
            className="grid grid-cols-2 p-0.5 rounded-md bg-[#ECECE7] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A]"
          >
            <button
              type="button"
              onClick={() => onChange({ compressionMode: 'quality' })}
              className={`py-1.5 px-2.5 text-xs font-semibold rounded transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                settings.compressionMode === 'quality'
                  ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE] border border-[#DCDCD6] dark:border-[#3A3A40]'
                  : 'text-[#575752] dark:text-[#A1A19A] border border-transparent'
              }`}
            >
              Quality Slider
            </button>
            <button
              type="button"
              onClick={() => onChange({ compressionMode: 'target-size' })}
              className={`py-1.5 px-2.5 text-xs font-semibold rounded transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                settings.compressionMode === 'target-size'
                  ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE] border border-[#DCDCD6] dark:border-[#3A3A40]'
                  : 'text-[#575752] dark:text-[#A1A19A] border border-transparent'
              }`}
            >
              Target KB Limit
            </button>
          </div>

          {settings.compressionMode === 'quality' ? (
            formatMeta.supportsQuality ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#575752] dark:text-[#A1A19A]">Encoding Quality</span>
                  <span className="font-mono font-semibold text-[#161614] dark:text-[#F2F2EE] tabular-nums">
                    {settings.quality}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Compression quality"
                  min={5}
                  max={100}
                  value={settings.quality}
                  onChange={(e) => onChange({ quality: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
                <div className="flex justify-between text-[11px] text-[#787872] dark:text-[#8E8E93]">
                  <span>Smallest file</span>
                  <span>Balanced (80%)</span>
                  <span>Maximum detail</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#62625C] dark:text-[#A1A19A] bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] rounded-md p-2.5">
                {formatMeta.label} is lossless. Switch to WebP or JPEG for quality compression, or
                use Target KB Limit to auto-scale dimensions.
              </p>
            )
          ) : (
            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor="input-target-kb"
                  className="block text-[11px] font-medium text-[#575752] dark:text-[#A1A19A] mb-1"
                >
                  Maximum Target File Size (KB)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="input-target-kb"
                    type="number"
                    inputMode="numeric"
                    min={10}
                    max={10240}
                    value={settings.targetSizeKB}
                    onChange={(e) =>
                      onChange({ targetSizeKB: Math.max(10, Number(e.target.value) || 10) })
                    }
                    className="flex-1 px-2.5 py-2 min-h-[44px] lg:min-h-0 font-mono text-base lg:text-sm tabular-nums rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <span className="font-mono text-xs text-[#62625C] dark:text-[#A1A19A]">KB</span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1">
                {TARGET_KB_SHORTCUTS.map((kb) => (
                  <button
                    key={kb}
                    type="button"
                    onClick={() => onChange({ targetSizeKB: kb })}
                    className={`py-2 lg:py-1 min-h-[38px] lg:min-h-0 font-mono text-[11px] tabular-nums rounded border cursor-pointer ${
                      settings.targetSizeKB === kb
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-[#F4F4F1] dark:bg-[#242427] text-[#161614] dark:text-[#E4E4DF] border-[#DCDCD6] dark:border-[#34343A]'
                    }`}
                  >
                    {kb >= 1024 ? '1MB' : `${kb}K`}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-[#575752] dark:text-[#A1A19A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoDownscaleForTarget}
                  onChange={(e) => onChange({ autoDownscaleForTarget: e.target.checked })}
                  className="rounded border-[#CFCFC8] accent-[#1D4ED8]"
                />
                <span>Auto-downscale pixels if quality alone exceeds target</span>
              </label>
            </div>
          )}

          {/* Solid Result Summary Box */}
          {activeItem && res && (
            <div className="rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#575752] dark:text-[#A1A19A]">Output Size</span>
                <span className="font-mono font-semibold text-[#161614] dark:text-[#F2F2EE] tabular-nums">
                  {formatBytes(res.sizeBytes)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#575752] dark:text-[#A1A19A]">Size Change</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    savedBytes >= 0
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : 'text-[#B45309] dark:text-[#FBBF24]'
                  }`}
                >
                  {savedBytes >= 0
                    ? `Reduced ${savedPct.toFixed(1)}%`
                    : `Increased ${Math.abs(savedPct).toFixed(1)}%`}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#575752] dark:text-[#A1A19A]">Applied Quality</span>
                <span className="font-mono text-[#161614] dark:text-[#E4E4DF] tabular-nums">
                  {res.appliedQuality}% · {res.width}×{res.height} px
                </span>
              </div>
              {settings.compressionMode === 'target-size' && (
                <div className="pt-1 border-t border-[#DCDCD6] dark:border-[#34343A] flex items-center gap-1.5 text-[11px]">
                  {res.reachedTarget ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                      <span className="text-[#15803D] dark:text-[#4ADE80] font-medium">
                        Under {settings.targetSizeKB} KB target
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                      <span className="text-[#B45309] dark:text-[#FBBF24] font-medium">
                        Minimum size reached; enable auto-downscale for smaller output
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Pinned Solid Action Footer */}
      <div className="shrink-0 p-4 border-t border-[#DCDCD6] dark:border-[#2E2E33] bg-[#FFFFFF] dark:bg-[#1B1B1D] space-y-2">
        <button
          type="button"
          onClick={onDownloadCurrent}
          disabled={!activeItem || !activeItem.result}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 lg:py-2.5 min-h-[46px] lg:min-h-0 text-xs font-semibold rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#D4D4CE] disabled:text-[#787872] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] dark:disabled:bg-[#2B2B30] dark:disabled:text-[#6E6E73] text-white transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Active Image</span>
        </button>

        {selectedCount > 1 && (
          <button
            type="button"
            onClick={onProcessAllSelected}
            disabled={isBatchProcessing}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 lg:py-2 min-h-[44px] lg:min-h-0 text-xs font-semibold rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#F4F4F1] dark:bg-[#242427] hover:bg-[#EAEAE5] dark:hover:bg-[#2E2E33] text-[#161614] dark:text-[#F2F2EE] transition-colors duration-150 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              {isBatchProcessing
                ? 'Converting Batch...'
                : `Apply Settings to All ${selectedCount} Selected`}
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}
