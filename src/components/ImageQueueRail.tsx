import { useRef, useState, useCallback, type DragEvent } from 'react';
import {
  CheckSquare,
  Plus,
  Square,
  Trash2,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';
import { formatBytes, formatMimeShort } from '../lib/imageEngine';
import type { ImageItem } from '../lib/types';

interface ImageQueueRailProps {
  items: ImageItem[];
  activeId: string | null;
  onSelectActive: (id: string) => void;
  onToggleItemSelected: (id: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onRemoveItem: (id: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onLoadSamples: () => void;
  isLoadingSamples: boolean;
}

export function ImageQueueRail({
  items,
  activeId,
  onSelectActive,
  onToggleItemSelected,
  onSelectAll,
  onDeselectAll,
  onRemoveItem,
  onAddFiles,
  onLoadSamples,
  isLoadingSamples,
}: ImageQueueRailProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const selectedCount = items.filter((item) => item.selected).length;
  const allSelected = items.length > 0 && selectedCount === items.length;

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        onAddFiles(e.dataTransfer.files);
      }
    },
    [onAddFiles],
  );

  return (
    <aside
      aria-label="Image queue"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="w-full lg:w-[276px] shrink-0 bg-[#FFFFFF] dark:bg-[#1B1B1D] border-b lg:border-b-0 lg:border-r border-[#DCDCD6] dark:border-[#2E2E33] flex flex-col min-h-0"
    >
      {/* Header & Add Action */}
      <div className="p-4 border-b border-[#DCDCD6] dark:border-[#2E2E33] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#161614] dark:text-[#F2F2EE]">
            Images
          </h2>
          <span className="font-mono text-xs text-[#62625C] dark:text-[#A1A19A] tabular-nums">
            {items.length} loaded
          </span>
        </div>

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

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] lg:min-h-0 text-xs font-semibold rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
              isDragging
                ? 'bg-[#EFF6FF] dark:bg-[#1E293B] border-[#1D4ED8] text-[#1D4ED8] dark:text-[#60A5FA]'
                : 'bg-[#F4F4F1] dark:bg-[#242427] border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#2C2C30]'
            }`}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Images</span>
          </button>

          <button
            type="button"
            onClick={onLoadSamples}
            disabled={isLoadingSamples}
            className="px-3 py-2 min-h-[44px] lg:min-h-0 text-xs font-medium rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#FFFFFF] dark:bg-[#1B1B1D] text-[#575752] dark:text-[#B5B5AE] hover:text-[#161614] dark:hover:text-[#F2F2EE] hover:bg-[#F4F4F1] dark:hover:bg-[#242427] transition-colors duration-150 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {isLoadingSamples ? 'Loading...' : 'Samples'}
          </button>
        </div>

        {items.length > 0 && (
          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={allSelected ? onDeselectAll : onSelectAll}
              className="inline-flex items-center gap-1.5 min-h-[36px] lg:min-h-0 text-[#575752] dark:text-[#A1A19A] hover:text-[#161614] dark:hover:text-[#F2F2EE] font-medium cursor-pointer"
            >
              {allSelected ? (
                <CheckSquare className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
              ) : (
                <Square className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
              )}
              <span>{allSelected ? 'Deselect All' : 'Select All'}</span>
            </button>
            <span className="font-mono text-[#62625C] dark:text-[#A1A19A] tabular-nums">
              {selectedCount} selected
            </span>
          </div>
        )}
      </div>

      {/* Queue List */}
      <div className="lg:flex-1 lg:overflow-y-auto divide-y divide-[#ECECE7] dark:divide-[#27272B]">
        {items.length === 0 ? (
          <div className="p-5 text-center space-y-2.5">
            <div className="w-10 h-10 mx-auto rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] flex items-center justify-center text-[#62625C] dark:text-[#A1A19A]">
              <Upload className="w-4 h-4" />
            </div>
            <p className="text-xs font-medium text-[#161614] dark:text-[#F2F2EE]">
              Drop images here to queue
            </p>
            <p className="text-xs text-[#62625C] dark:text-[#A1A19A] leading-relaxed">
              PNG, JPEG, WebP, GIF, BMP, or SVG. Select multiple files for batch resizing.
            </p>
          </div>
        ) : (
          items.map((item) => {
            const isActive = item.id === activeId;
            const res = item.result;
            const deltaPct = res
              ? ((res.sizeBytes - item.originalSizeBytes) / Math.max(1, item.originalSizeBytes)) * 100
              : null;

            return (
              <div
                key={item.id}
                onClick={() => onSelectActive(item.id)}
                className={`group flex items-start gap-2.5 p-3 transition-colors duration-100 cursor-pointer ${
                  isActive
                    ? 'bg-[#F0F4FF] dark:bg-[#1E2638]'
                    : 'bg-[#FFFFFF] dark:bg-[#1B1B1D] hover:bg-[#F7F7F4] dark:hover:bg-[#222225]'
                }`}
              >
                <button
                  type="button"
                  aria-label={item.selected ? `Deselect ${item.name}` : `Select ${item.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleItemSelected(item.id);
                  }}
                  className="mt-1 shrink-0 text-[#62625C] dark:text-[#A1A19A] hover:text-[#1D4ED8] dark:hover:text-[#3B82F6] cursor-pointer"
                >
                  {item.selected ? (
                    <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>

                <div className="w-11 h-11 rounded bg-[#ECECE7] dark:bg-[#26262A] border border-[#DCDCD6] dark:border-[#34343A] overflow-hidden shrink-0 flex items-center justify-center">
                  {item.originalObjectUrl ? (
                    <img
                      src={item.originalObjectUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-4 h-4 text-[#787872]" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <p
                      className={`text-xs font-semibold truncate ${
                        isActive
                          ? 'text-[#1D4ED8] dark:text-[#93C5FD]'
                          : 'text-[#161614] dark:text-[#F2F2EE]'
                      }`}
                      title={item.name}
                    >
                      {item.name}
                    </p>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveItem(item.id);
                      }}
                      className="p-1 text-[#787872] hover:text-[#DC2626] dark:hover:text-[#F87171] opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="font-mono text-[11px] text-[#62625C] dark:text-[#A1A19A] tabular-nums truncate">
                    {item.originalWidth}×{item.originalHeight} · {formatBytes(item.originalSizeBytes)} ·{' '}
                    {formatMimeShort(item.originalMimeType)}
                  </p>

                  {item.status === 'processing' ? (
                    <p className="font-mono text-[11px] text-[#1D4ED8] dark:text-[#60A5FA]">
                      Processing...
                    </p>
                  ) : res ? (
                    <p className="font-mono text-[11px] tabular-nums truncate">
                      <span className="text-[#161614] dark:text-[#E4E4DF]">
                        {res.width}×{res.height} · {formatBytes(res.sizeBytes)}
                      </span>
                      {deltaPct !== null && (
                        <span
                          className={`ml-1.5 font-medium ${
                            deltaPct <= 0
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#B45309] dark:text-[#FBBF24]'
                          }`}
                        >
                          {deltaPct <= 0 ? `${deltaPct.toFixed(0)}%` : `+${deltaPct.toFixed(0)}%`}
                        </span>
                      )}
                    </p>
                  ) : item.status === 'error' ? (
                    <p className="text-[11px] text-[#DC2626] dark:text-[#F87171] truncate">
                      {item.errorMessage || 'Processing failed'}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
