import { Download } from 'lucide-react';
import type { WorkspaceTab } from '../lib/types';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  selectedCount: number;
  isExporting: boolean;
  onExportSelected: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'batch', label: 'Batch Queue' },
  { id: 'presets', label: 'Presets' },
  { id: 'url', label: 'URL Loader' },
];

export function TopBar({
  activeTab,
  onTabChange,
  selectedCount,
  isExporting,
  onExportSelected,
}: TopBarProps) {
  return (
    <header className="h-14 shrink-0 bg-[#FFFFFF] dark:bg-[#1B1B1D] border-b border-[#DCDCD6] dark:border-[#2E2E33] px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
      {/* Zone 1: Single text wordmark */}
      <button
        type="button"
        onClick={() => onTabChange('studio')}
        className="font-display text-lg font-bold tracking-tight text-[#161614] dark:text-[#F2F2EE] whitespace-nowrap shrink-0 min-h-[44px] md:min-h-0 inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] cursor-pointer"
      >
        PixelPress
      </button>

      {/* Zone 2: Clean single-line text navigation links (hidden on phones where MobileBottomNav handles thumb navigation) */}
      <nav aria-label="Workspace navigation" className="hidden md:flex items-center gap-7">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative h-14 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#1D4ED8] ${
                isActive
                  ? 'text-[#161614] dark:text-[#F2F2EE]'
                  : 'text-[#62625C] dark:text-[#A1A19A] hover:text-[#161614] dark:hover:text-[#F2F2EE]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#1D4ED8] dark:bg-[#3B82F6]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action button */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={onExportSelected}
          disabled={selectedCount === 0 || isExporting}
          className="inline-flex items-center gap-2 px-3.5 md:px-4 py-2 min-h-[40px] md:min-h-0 text-xs font-semibold rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] active:bg-[#1E3A8A] disabled:bg-[#D4D4CE] disabled:text-[#787872] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] dark:disabled:bg-[#2B2B30] dark:disabled:text-[#6E6E73] text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="tabular-nums">
            {isExporting
              ? 'Exporting...'
              : selectedCount > 1
                ? `Export ZIP (${selectedCount})`
                : selectedCount === 1
                  ? 'Export Image'
                  : 'Export'}
          </span>
        </button>
      </div>
    </header>
  );
}
