import { Bookmark, Layers, Link2, SlidersHorizontal } from 'lucide-react';
import type { WorkspaceTab } from '../lib/types';

interface MobileBottomNavProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  queueCount: number;
}

export function MobileBottomNav({
  activeTab,
  onTabChange,
  queueCount,
}: MobileBottomNavProps) {
  const items: {
    id: WorkspaceTab;
    label: string;
    icon: typeof SlidersHorizontal;
  }[] = [
    { id: 'studio', label: 'Studio', icon: SlidersHorizontal },
    { id: 'batch', label: queueCount > 0 ? `Queue (${queueCount})` : 'Queue', icon: Layers },
    { id: 'presets', label: 'Presets', icon: Bookmark },
    { id: 'url', label: 'URL', icon: Link2 },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFFFF] dark:bg-[#1B1B1D] border-t border-[#DCDCD6] dark:border-[#2E2E33] pb-safe"
    >
      <div className="grid grid-cols-4 h-14">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                  : 'text-[#62625C] dark:text-[#A1A19A]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-4 right-4 h-0.5 bg-[#1D4ED8] dark:bg-[#3B82F6]"
                />
              )}
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[11px] font-medium leading-none whitespace-nowrap tabular-nums">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
