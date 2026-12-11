import { useState, type FormEvent } from 'react';
import { BookmarkPlus, Check, Trash2 } from 'lucide-react';
import { getFormatMeta } from '../lib/imageEngine';
import type { ProcessSettings, ResizePreset } from '../lib/types';

interface PresetsViewProps {
  presets: ResizePreset[];
  currentSettings: ProcessSettings;
  onApplyPreset: (preset: ResizePreset) => void;
  onSaveCustomPreset: (name: string, description: string) => Promise<void>;
  onDeleteCustomPreset: (id: string) => Promise<void>;
  serverAvailable: boolean;
}

const CATEGORIES = [
  'All',
  'Web & Social',
  'Size Reducers',
  'Icons & Favicons',
  'Print & Standard',
  'Custom',
] as const;

export function PresetsView({
  presets,
  currentSettings,
  onApplyPreset,
  onSaveCustomPreset,
  onDeleteCustomPreset,
  serverAvailable,
}: PresetsViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [presetName, setPresetName] = useState('');
  const [presetDesc, setPresetDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const visiblePresets =
    selectedCategory === 'All'
      ? presets
      : presets.filter((p) => p.category === selectedCategory);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    setSaving(true);
    try {
      await onSaveCustomPreset(presetName.trim(), presetDesc.trim());
      setPresetName('');
      setPresetDesc('');
    } finally {
      setSaving(false);
    }
  };

  const describePresetSpec = (s: Partial<ProcessSettings>): string => {
    const parts: string[] = [];
    if (s.resizeMode === 'dynamic') {
      if (s.dynamicStrategy === 'percentage' && s.scalePercent) {
        parts.push(`Dynamic ${s.scalePercent}%`);
      } else if (s.maxWidth || s.maxHeight) {
        parts.push(`Max ${s.maxWidth || '∞'}×${s.maxHeight || '∞'} px`);
      }
    } else if (s.width && s.height) {
      parts.push(`${s.width}×${s.height} px`);
    }
    if (s.format) {
      parts.push(getFormatMeta(s.format).label);
    }
    if (s.compressionMode === 'target-size' && s.targetSizeKB) {
      parts.push(`≤ ${s.targetSizeKB} KB`);
    } else if (s.quality) {
      parts.push(`Q${s.quality}`);
    }
    return parts.join(' · ');
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[#F4F4F1] dark:bg-[#121213] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#161614] dark:text-[#F2F2EE]">
              Resize & Conversion Presets
            </h1>
            <p className="mt-1 text-sm text-[#575752] dark:text-[#A1A19A]">
              Apply static pixel profiles or dynamic target-KB optimizers in one click, or save your own custom recipes.
            </p>
          </div>
          <p className="text-xs text-[#62625C] dark:text-[#A1A19A]">
            {serverAvailable
              ? 'Custom presets sync with server + browser storage'
              : 'Custom presets saved locally in browser storage'}
          </p>
        </div>

        {/* Save Current Settings as Custom Preset */}
        <form
          onSubmit={handleSave}
          className="bg-[#FFFFFF] dark:bg-[#1B1B1D] border border-[#DCDCD6] dark:border-[#2E2E33] rounded-md p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-[#161614] dark:text-[#F2F2EE]">
              Save Current Studio Settings as a Preset
            </h2>
            <span className="font-mono text-xs text-[#575752] dark:text-[#A1A19A] tabular-nums">
              {describePresetSpec(currentSettings)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={60}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Preset name (e.g. Blog Cover 1600px WebP)"
              className="px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-xs rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] focus:outline-none focus:border-[#1D4ED8]"
            />
            <input
              type="text"
              maxLength={140}
              value={presetDesc}
              onChange={(e) => setPresetDesc(e.target.value)}
              placeholder="Short note (optional)"
              className="px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-base sm:text-xs rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] focus:outline-none focus:border-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={saving || !presetName.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold rounded-md bg-[#161614] dark:bg-[#F2F2EE] text-white dark:text-[#121213] hover:bg-[#2E2E2B] dark:hover:bg-[#DCDCD6] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Custom Preset'}</span>
            </button>
          </div>
        </form>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-[#FFFFFF] dark:bg-[#1B1B1D] text-[#575752] dark:text-[#A1A19A] border-[#DCDCD6] dark:border-[#2E2E33] hover:text-[#161614] dark:hover:text-[#F2F2EE]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Preset Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visiblePresets.map((preset) => (
            <div
              key={preset.id}
              className="bg-[#FFFFFF] dark:bg-[#1B1B1D] border border-[#DCDCD6] dark:border-[#2E2E33] rounded-md p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#161614] dark:text-[#F2F2EE]">
                      {preset.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#62625C] dark:text-[#A1A19A]">
                      {preset.category} · {preset.settings.resizeMode === 'dynamic' ? 'Dynamic' : 'Static'}
                    </p>
                  </div>
                  {!preset.isBuiltIn && (
                    <button
                      type="button"
                      aria-label={`Delete ${preset.name}`}
                      onClick={() => onDeleteCustomPreset(preset.id)}
                      className="p-1.5 text-[#787872] hover:text-[#DC2626] dark:hover:text-[#F87171] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-[#575752] dark:text-[#B5B5AE] leading-relaxed">
                  {preset.description || 'Custom user-saved resizing configuration.'}
                </p>

                <p className="font-mono text-xs text-[#161614] dark:text-[#E4E4DF] tabular-nums pt-1">
                  {describePresetSpec(preset.settings)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onApplyPreset(preset)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] hover:bg-[#1D4ED8] hover:text-white hover:border-[#1D4ED8] dark:hover:bg-[#2563EB] dark:hover:border-[#2563EB] transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Apply & Open in Studio</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
