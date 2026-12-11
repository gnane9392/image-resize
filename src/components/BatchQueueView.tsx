import { useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  Eye,
  Layers,
  Plus,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import { formatBytes, formatMimeShort } from '../lib/imageEngine';
import type { ImageItem } from '../lib/types';

type QueueFilter = 'all' | 'selected' | 'reduced';

interface BatchQueueViewProps {
  items: ImageItem[];
  onToggleItemSelected: (id: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onInspectItem: (id: string) => void;
  onDownloadItem: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onRemoveSelected: () => void;
  onAddFiles: (files: FileList | File[]) => void;
  onLoadSamples: () => void;
  onProcessAllSelected: () => void;
  onExportSelected: () => void;
  isBatchProcessing: boolean;
  isExporting: boolean;
}

export function BatchQueueView({
  items,
  onToggleItemSelected,
  onSelectAll,
  onDeselectAll,
  onInspectItem,
  onDownloadItem,
  onRemoveItem,
  onRemoveSelected,
  onAddFiles,
  onLoadSamples,
  onProcessAllSelected,
  onExportSelected,
  isBatchProcessing,
  isExporting,
}: BatchQueueViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<QueueFilter>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedItems = useMemo(() => items.filter((i) => i.selected), [items]);
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'selected' && !item.selected) return false;
      if (
        filter === 'reduced' &&
        (!item.result || item.result.sizeBytes >= item.originalSizeBytes)
      ) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, searchQuery, filter]);

  const totals = useMemo(() => {
    const origBytes = selectedItems.reduce((sum, i) => sum + i.originalSizeBytes, 0);
    const outBytes = selectedItems.reduce(
      (sum, i) => sum + (i.result ? i.result.sizeBytes : i.originalSizeBytes),
      0,
    );
    const processedCount = selectedItems.filter((i) => Boolean(i.result)).length;
    const savedBytes = origBytes - outBytes;
    const savedPct = origBytes > 0 ? (savedBytes / origBytes) * 100 : 0;
    return { origBytes, outBytes, processedCount, savedBytes, savedPct };
  }, [selectedItems]);

  return (
    <main className="flex-1 overflow-y-auto bg-[#F4F4F1] dark:bg-[#121213] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#161614] dark:text-[#F2F2EE]">
              Batch Image Queue
            </h1>
            <p className="mt-1 text-sm text-[#575752] dark:text-[#A1A19A]">
              Select multiple images, apply your current pixel and format settings in bulk, and export as a ZIP archive.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#FFFFFF] dark:bg-[#1B1B1D] text-[#161614] dark:text-[#F2F2EE] hover:bg-[#ECECE7] dark:hover:bg-[#242427] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Images</span>
            </button>

            <button
              type="button"
              onClick={onProcessAllSelected}
              disabled={selectedItems.length === 0 || isBatchProcessing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#FFFFFF] dark:bg-[#1B1B1D] text-[#161614] dark:text-[#F2F2EE] hover:bg-[#ECECE7] dark:hover:bg-[#242427] disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {isBatchProcessing
                  ? 'Processing...'
                  : `Convert Selected (${selectedItems.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={onExportSelected}
              disabled={selectedItems.length === 0 || isExporting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#D4D4CE] disabled:text-[#787872] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] dark:disabled:bg-[#2B2B30] dark:disabled:text-[#6E6E73] text-white transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {isExporting
                  ? 'Exporting...'
                  : selectedItems.length > 1
                    ? `Download ZIP (${selectedItems.length})`
                    : 'Download Selected'}
              </span>
            </button>
          </div>
        </div>

        {/* Summary Strip (Flat 4-column structural grid, single-level surface) */}
        <div className="grid grid-cols-2 md:grid-cols-4 bg-[#FFFFFF] dark:bg-[#1B1B1D] border border-[#DCDCD6] dark:border-[#2E2E33] rounded-md divide-y md:divide-y-0 md:divide-x divide-[#ECECE7] dark:divide-[#27272B]">
          <div className="p-4">
            <p className="text-xs text-[#62625C] dark:text-[#A1A19A]">Selected Queue</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#161614] dark:text-[#F2F2EE] tabular-nums">
              {selectedItems.length} / {items.length}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#62625C] dark:text-[#A1A19A]">Original Total</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#161614] dark:text-[#F2F2EE] tabular-nums">
              {formatBytes(totals.origBytes)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#62625C] dark:text-[#A1A19A]">Converted Total</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#161614] dark:text-[#F2F2EE] tabular-nums">
              {formatBytes(totals.outBytes)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#62625C] dark:text-[#A1A19A]">Net Size Reduction</p>
            <p
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                totals.savedBytes >= 0
                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                  : 'text-[#B45309] dark:text-[#FBBF24]'
              }`}
            >
              {totals.origBytes === 0
                ? '0%'
                : totals.savedBytes >= 0
                  ? `-${totals.savedPct.toFixed(1)}% (${formatBytes(totals.savedBytes)})`
                  : `+${Math.abs(totals.savedPct).toFixed(1)}%`}
            </p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-[#FFFFFF] dark:bg-[#1B1B1D] border border-[#DCDCD6] dark:border-[#2E2E33] rounded-md overflow-hidden">
          <div className="p-3 border-b border-[#DCDCD6] dark:border-[#2E2E33] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#787872] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by filename..."
                  className="pl-8 pr-3 py-2 sm:py-1.5 text-base sm:text-xs rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] placeholder:text-[#787872] focus:outline-none focus:border-[#1D4ED8] w-full sm:w-56"
                />
              </div>

              <div className="inline-flex p-0.5 rounded-md bg-[#ECECE7] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'selected', label: 'Selected' },
                    { id: 'reduced', label: 'Reduced' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 sm:px-2.5 py-1.5 sm:py-1 min-h-[36px] sm:min-h-0 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                      filter === tab.id
                        ? 'bg-[#FFFFFF] dark:bg-[#141416] text-[#161614] dark:text-[#F2F2EE]'
                        : 'text-[#575752] dark:text-[#A1A19A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedItems.length > 0 && (
              <button
                type="button"
                onClick={onRemoveSelected}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2E1A1A] rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Selected ({selectedItems.length})</span>
              </button>
            )}
          </div>

          {/* High-Density Data Table */}
          {items.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm font-semibold text-[#161614] dark:text-[#F2F2EE]">
                No images in the batch queue yet
              </p>
              <p className="text-xs text-[#62625C] dark:text-[#A1A19A]">
                Upload images from your device or load our 3 studio photographs to test batch pixel resizing and ZIP export.
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 text-xs font-semibold rounded-md bg-[#1D4ED8] text-white hover:bg-[#1E40AF] cursor-pointer"
                >
                  Select Images
                </button>
                <button
                  type="button"
                  onClick={onLoadSamples}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#F4F4F1] dark:bg-[#242427] text-[#161614] dark:text-[#F2F2EE] cursor-pointer"
                >
                  Load 3 Studio Samples
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile Touch Card List (< md) */}
              <div className="md:hidden divide-y divide-[#ECECE7] dark:divide-[#27272B]">
                <div className="px-4 py-2.5 bg-[#F8F8F6] dark:bg-[#171719] flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={allSelected ? onDeselectAll : onSelectAll}
                    className="inline-flex items-center gap-2 min-h-[36px] font-medium text-[#575752] dark:text-[#A1A19A] cursor-pointer"
                  >
                    {allSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                    <span>{allSelected ? 'Deselect All' : 'Select All'}</span>
                  </button>
                  <span className="font-mono text-[#62625C] dark:text-[#A1A19A] tabular-nums">
                    {filteredItems.length} item{filteredItems.length === 1 ? '' : 's'}
                  </span>
                </div>

                {filteredItems.map((item) => {
                  const res = item.result;
                  const deltaPct = res
                    ? ((res.sizeBytes - item.originalSizeBytes) /
                        Math.max(1, item.originalSizeBytes)) *
                      100
                    : null;

                  return (
                    <div key={item.id} className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          aria-label={item.selected ? `Deselect ${item.name}` : `Select ${item.name}`}
                          onClick={() => onToggleItemSelected(item.id)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center -ml-2 cursor-pointer"
                        >
                          {item.selected ? (
                            <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />
                          ) : (
                            <Square className="w-4 h-4 text-[#787872]" />
                          )}
                        </button>

                        <img
                          src={item.originalObjectUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded object-cover border border-[#DCDCD6] dark:border-[#34343A] shrink-0"
                        />

                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-xs font-semibold text-[#161614] dark:text-[#F2F2EE] truncate">
                            {item.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#62625C] dark:text-[#A1A19A] tabular-nums">
                            {item.originalWidth}×{item.originalHeight} · {formatBytes(item.originalSizeBytes)} · {formatMimeShort(item.originalMimeType)}
                          </p>
                          {res ? (
                            <p className="font-mono text-[11px] tabular-nums text-[#161614] dark:text-[#E4E4DF]">
                              → {res.width}×{res.height} · {formatBytes(res.sizeBytes)} · {formatMimeShort(res.format)}
                              {deltaPct !== null && (
                                <span
                                  className={`ml-1.5 font-semibold ${
                                    deltaPct <= 0
                                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                                      : 'text-[#B45309] dark:text-[#FBBF24]'
                                  }`}
                                >
                                  {deltaPct <= 0 ? `${deltaPct.toFixed(1)}% saved` : `+${deltaPct.toFixed(1)}%`}
                                </span>
                              )}
                            </p>
                          ) : (
                            <p className="font-mono text-[11px] text-[#62625C] dark:text-[#A1A19A]">
                              {item.status === 'processing' ? 'Working...' : 'Pending conversion'}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectItem(item.id)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] text-xs font-medium rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#F4F4F1] dark:bg-[#242427] text-[#161614] dark:text-[#F2F2EE] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadItem(item.id)}
                          disabled={!res}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] text-xs font-medium rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#F4F4F1] dark:bg-[#242427] text-[#161614] dark:text-[#F2F2EE] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] text-xs font-medium rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#FFFFFF] dark:bg-[#1B1B1D] text-[#DC2626] dark:text-[#F87171] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Laptop High-Density Spreadsheet Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DCDCD6] dark:border-[#2E2E33] bg-[#F8F8F6] dark:bg-[#171719] text-[11px] font-semibold text-[#575752] dark:text-[#A1A19A]">
                    <th className="py-2.5 pl-4 pr-2 w-10">
                      <button
                        type="button"
                        aria-label={allSelected ? 'Deselect all rows' : 'Select all rows'}
                        onClick={allSelected ? onDeselectAll : onSelectAll}
                        className="flex items-center text-[#575752] dark:text-[#A1A19A] cursor-pointer"
                      >
                        {allSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Image File</th>
                    <th className="py-2.5 px-3 text-right">Original Pixels</th>
                    <th className="py-2.5 px-3 text-right">Output Pixels</th>
                    <th className="py-2.5 px-3 text-right">Original Size</th>
                    <th className="py-2.5 px-3 text-right">Output Size</th>
                    <th className="py-2.5 px-3 text-right">Change</th>
                    <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECECE7] dark:divide-[#27272B] text-xs">
                  {filteredItems.map((item) => {
                    const res = item.result;
                    const deltaPct = res
                      ? ((res.sizeBytes - item.originalSizeBytes) /
                          Math.max(1, item.originalSizeBytes)) *
                        100
                      : null;

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#F7F7F4] dark:hover:bg-[#222225] transition-colors"
                      >
                        <td className="py-2.5 pl-4 pr-2">
                          <button
                            type="button"
                            aria-label={item.selected ? `Deselect ${item.name}` : `Select ${item.name}`}
                            onClick={() => onToggleItemSelected(item.id)}
                            className="flex items-center cursor-pointer"
                          >
                            {item.selected ? (
                              <CheckSquare className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" />
                            ) : (
                              <Square className="w-4 h-4 text-[#787872]" />
                            )}
                          </button>
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-[180px]">
                            <img
                              src={item.originalObjectUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded object-cover border border-[#DCDCD6] dark:border-[#34343A] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-[#161614] dark:text-[#F2F2EE] truncate max-w-[220px]">
                                {item.name}
                              </p>
                              <p className="font-mono text-[11px] text-[#62625C] dark:text-[#A1A19A]">
                                {formatMimeShort(item.originalMimeType)}
                                {res ? ` → ${formatMimeShort(res.format)}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#575752] dark:text-[#A1A19A] whitespace-nowrap">
                          {item.originalWidth} × {item.originalHeight}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#161614] dark:text-[#F2F2EE] whitespace-nowrap">
                          {res ? `${res.width} × ${res.height}` : '—'}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#575752] dark:text-[#A1A19A] whitespace-nowrap">
                          {formatBytes(item.originalSizeBytes)}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#161614] dark:text-[#F2F2EE] whitespace-nowrap">
                          {item.status === 'processing'
                            ? 'Working...'
                            : res
                              ? formatBytes(res.sizeBytes)
                              : 'Pending'}
                        </td>

                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                          {deltaPct !== null ? (
                            <span
                              className={
                                deltaPct <= 0
                                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                                  : 'text-[#B45309] dark:text-[#FBBF24]'
                              }
                            >
                              {deltaPct <= 0
                                ? `${deltaPct.toFixed(1)}% saved`
                                : `+${deltaPct.toFixed(1)}%`}
                            </span>
                          ) : (
                            <span className="text-[#787872]">—</span>
                          )}
                        </td>

                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onInspectItem(item.id)}
                              title="Inspect in Studio"
                              className="p-1.5 rounded text-[#575752] dark:text-[#A1A19A] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] hover:bg-[#ECECE7] dark:hover:bg-[#2A2A2E] cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadItem(item.id)}
                              disabled={!res}
                              title="Download converted file"
                              className="p-1.5 rounded text-[#575752] dark:text-[#A1A19A] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] hover:bg-[#ECECE7] dark:hover:bg-[#2A2A2E] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.id)}
                              title="Remove from queue"
                              className="p-1.5 rounded text-[#575752] dark:text-[#A1A19A] hover:text-[#DC2626] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2E1A1A] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
