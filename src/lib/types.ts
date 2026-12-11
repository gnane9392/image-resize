export type ResizeMode = 'static' | 'dynamic';

export type DynamicStrategy = 'percentage' | 'max-bounds';

export type FitMode = 'contain' | 'cover' | 'exact';

export type ResamplingMode = 'smooth' | 'pixelated';

export type OutputFormat =
  | 'image/webp'
  | 'image/jpeg'
  | 'image/png'
  | 'image/bmp'
  | 'image/x-icon'
  | 'image/avif';

export type CompressionMode = 'quality' | 'target-size';

export type RuntimePreference = 'auto' | 'static-only' | 'dynamic-server';

export type WorkspaceTab = 'studio' | 'batch' | 'presets' | 'url';

export interface ProcessSettings {
  resizeMode: ResizeMode;
  // Static pixel dimensions
  width: number;
  height: number;
  lockAspectRatio: boolean;
  fitMode: FitMode;
  padBackground: boolean;
  // Dynamic scaling options
  dynamicStrategy: DynamicStrategy;
  scalePercent: number;
  maxWidth: number;
  maxHeight: number;
  allowUpscale: boolean;
  // Resampling & format
  resampling: ResamplingMode;
  format: OutputFormat;
  matteColor: string;
  // Compression & size reduction
  compressionMode: CompressionMode;
  quality: number; // 1 - 100
  targetSizeKB: number;
  autoDownscaleForTarget: boolean;
  // Output naming
  filenameSuffix: string;
}

export interface ProcessedResult {
  blob: Blob;
  objectUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
  format: OutputFormat;
  appliedQuality: number;
  reachedTarget: boolean;
  durationMs: number;
}

export interface ImageItem {
  id: string;
  name: string;
  sourceType: 'file' | 'url' | 'sample';
  sourceUrl?: string;
  originalBlob: Blob;
  originalObjectUrl: string;
  originalWidth: number;
  originalHeight: number;
  originalSizeBytes: number;
  originalMimeType: string;
  selected: boolean;
  status: 'idle' | 'processing' | 'done' | 'error';
  errorMessage?: string;
  result?: ProcessedResult;
}

export interface ResizePreset {
  id: string;
  name: string;
  category: 'Web & Social' | 'Icons & Favicons' | 'Size Reducers' | 'Print & Standard' | 'Custom';
  description: string;
  isBuiltIn?: boolean;
  settings: Partial<ProcessSettings>;
}

export interface SampleAsset {
  id: string;
  title: string;
  subtitle: string;
  filename: string;
  src: string;
  aspectLabel: string;
}
