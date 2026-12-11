import { useState, type FormEvent } from 'react';
import { Check, Copy, Globe, HardDrive, Link2, RefreshCw } from 'lucide-react';
import { encodeSettingsToQuery } from '../lib/imageEngine';
import type { ProcessSettings, RuntimePreference } from '../lib/types';

interface DynamicUrlViewProps {
  settings: ProcessSettings;
  runtimePreference: RuntimePreference;
  onChangeRuntimePreference: (pref: RuntimePreference) => void;
  serverAvailable: boolean;
  onLoadRemoteUrl: (url: string) => Promise<void>;
  isLoadingRemote: boolean;
  remoteError: string | null;
}

export function DynamicUrlView({
  settings,
  runtimePreference,
  onChangeRuntimePreference,
  serverAvailable,
  onLoadRemoteUrl,
  isLoadingRemote,
  remoteError,
}: DynamicUrlViewProps) {
  const [urlInput, setUrlInput] = useState('');
  const [copied, setCopied] = useState(false);

  const query = encodeSettingsToQuery(settings, urlInput.trim() || undefined);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareableUrl = `${origin}/?${query}`;

  const handleFetchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    await onLoadRemoteUrl(urlInput.trim());
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareableUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const effectiveMode =
    runtimePreference === 'static-only'
      ? 'Static Browser-Only'
      : serverAvailable
        ? 'Dynamic Hybrid (Server Proxy + Client Canvas)'
        : 'Static Fallback (Server Offline)';

  return (
    <main className="flex-1 overflow-y-auto bg-[#F4F4F1] dark:bg-[#121213] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#161614] dark:text-[#F2F2EE]">
            Static & Dynamic Engine + URL Loader
          </h1>
          <p className="mt-1 text-sm text-[#575752] dark:text-[#A1A19A]">
            Load remote images dynamically by URL, generate shareable query-parameter links, or switch between pure static offline processing and dynamic server-assisted mode.
          </p>
        </div>

        {/* Remote URL Loader */}
        <section className="bg-[#FFFFFF] dark:bg-[#1B1B1D] border border-[#DCDCD6] dark:border-[#2E2E33] rounded-md p-4 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-[#161614] dark:text-[#F2F2EE]">
              Load Remote Image Dynamically
            </h2>
            <p className="text-xs text-[#575752] dark:text-[#A1A19A]">
              Paste any direct public image URL (PNG, JPEG, WebP, GIF, or BMP). In Dynamic mode, our Express proxy fetches cross-origin images safely so you can resize and convert them immediately.
            </p>
          </div>

          <form onSubmit={handleFetchSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-[#787872] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                required
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                className="w-full pl-9 pr-3 py-2.5 min-h-[44px] sm:min-h-0 text-base sm:text-sm font-mono rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#F2F2EE] placeholder:text-[#787872] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <button
              type="submit"
              disabled={isLoadingRemote || !urlInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] sm:min-h-0 text-xs font-semibold rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#D4D4CE] disabled:text-[#787872] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRemote ? 'animate-spin' : ''}`} />
              <span>{isLoadingRemote ? 'Fetching Image...' : 'Fetch & Open in Studio'}</span>
            </button>
          </form>

          {remoteError && (
            <div className="p-3 rounded-md bg-[#FEF2F2] dark:bg-[#2C1618] border border-[#FECACA] dark:border-[#5C2327] text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
              {remoteError}
            </div>
          )}
        </section>

        {/* Shareable Dynamic Configuration URL */}
        <section className="bg-[#FFFFFF] dark:bg-[#1B1B1D] border border-[#DCDCD6] dark:border-[#2E2E33] rounded-md p-4 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-[#161614] dark:text-[#F2F2EE]">
              Dynamic Configuration Link
            </h2>
            <p className="text-xs text-[#575752] dark:text-[#A1A19A]">
              Opening this link automatically configures PixelPress with your current pixel dimensions, resize mode, output format, and compression target—and loads the URL above if entered.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              readOnly
              value={shareableUrl}
              aria-label="Dynamic configuration URL"
              className="flex-1 px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 font-mono text-xs rounded-md bg-[#F4F4F1] dark:bg-[#242427] border border-[#DCDCD6] dark:border-[#34343A] text-[#161614] dark:text-[#E4E4DF]"
            />
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 text-xs font-semibold rounded-md border border-[#DCDCD6] dark:border-[#34343A] bg-[#F4F4F1] dark:bg-[#242427] text-[#161614] dark:text-[#F2F2EE] hover:bg-[#EAEAE5] dark:hover:bg-[#2E2E33] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied Link' : 'Copy Link'}</span>
            </button>
          </div>
        </section>

        {/* Static vs Dynamic Runtime Selector */}
        <section className="bg-[#FFFFFF] dark:bg-[#1B1B1D] border border-[#DCDCD6] dark:border-[#2E2E33] rounded-md p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#161614] dark:text-[#F2F2EE]">
              Execution Architecture
            </h2>
            <span className="font-mono text-xs text-[#575752] dark:text-[#A1A19A]">
              Active: {effectiveMode}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onChangeRuntimePreference('static-only')}
              className={`text-left p-4 rounded-md border transition-colors cursor-pointer space-y-1.5 ${
                runtimePreference === 'static-only'
                  ? 'bg-[#F0F4FF] dark:bg-[#1E2638] border-[#1D4ED8] dark:border-[#3B82F6]'
                  : 'bg-[#F4F4F1] dark:bg-[#242427] border-[#DCDCD6] dark:border-[#34343A] hover:border-[#1D4ED8]'
              }`}
            >
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span className="font-display text-sm font-semibold text-[#161614] dark:text-[#F2F2EE]">
                  Static Mode (100% Client-Side)
                </span>
              </div>
              <p className="text-xs text-[#575752] dark:text-[#A1A19A] leading-relaxed">
                Zero network requests. All pixel resizing, WebP/JPEG/PNG/BMP/ICO encoding, target-KB compression, ZIP exports, and preset storage execute directly inside your browser.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChangeRuntimePreference('auto')}
              className={`text-left p-4 rounded-md border transition-colors cursor-pointer space-y-1.5 ${
                runtimePreference !== 'static-only'
                  ? 'bg-[#F0F4FF] dark:bg-[#1E2638] border-[#1D4ED8] dark:border-[#3B82F6]'
                  : 'bg-[#F4F4F1] dark:bg-[#242427] border-[#DCDCD6] dark:border-[#34343A] hover:border-[#1D4ED8]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#1D4ED8] dark:text-[#60A5FA]" />
                <span className="font-display text-sm font-semibold text-[#161614] dark:text-[#F2F2EE]">
                  Dynamic Hybrid Mode (Auto)
                </span>
              </div>
              <p className="text-xs text-[#575752] dark:text-[#A1A19A] leading-relaxed">
                Uses the Express backend for CORS-free remote URL image fetching and dynamic preset sync whenever online, automatically falling back to static local mode when offline.
              </p>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
