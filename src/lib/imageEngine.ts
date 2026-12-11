import JSZip from 'jszip';
import type { ImageItem, OutputFormat, ProcessSettings, ProcessedResult } from './types';

export interface FormatMeta {
  mime: OutputFormat;
  label: string;
  extension: string;
  supportsQuality: boolean;
  supportsAlpha: boolean;
  description: string;
}

export const FORMAT_CATALOG: FormatMeta[] = [
  {
    mime: 'image/webp',
    label: 'WebP',
    extension: 'webp',
    supportsQuality: true,
    supportsAlpha: true,
    description: 'Modern web format with best size-to-quality ratio and transparency.',
  },
  {
    mime: 'image/jpeg',
    label: 'JPEG',
    extension: 'jpg',
    supportsQuality: true,
    supportsAlpha: false,
    description: 'Universal photographic format with strong lossy compression.',
  },
  {
    mime: 'image/png',
    label: 'PNG',
    extension: 'png',
    supportsQuality: false,
    supportsAlpha: true,
    description: 'Lossless format preserving crisp edges and alpha transparency.',
  },
  {
    mime: 'image/bmp',
    label: 'BMP',
    extension: 'bmp',
    supportsQuality: false,
    supportsAlpha: false,
    description: 'Uncompressed 24-bit bitmap for raw hardware and legacy pipelines.',
  },
  {
    mime: 'image/x-icon',
    label: 'ICO',
    extension: 'ico',
    supportsQuality: false,
    supportsAlpha: true,
    description: 'Browser favicon and Windows icon container (clamped up to 256 px).',
  },
  {
    mime: 'image/avif',
    label: 'AVIF',
    extension: 'avif',
    supportsQuality: true,
    supportsAlpha: true,
    description: 'Next-generation ultra-compact format when supported by browser.',
  },
];

let cachedAvifSupport: boolean | null = null;

export async function detectAvifEncodeSupport(): Promise<boolean> {
  if (cachedAvifSupport !== null) return cachedAvifSupport;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/avif', 0.8),
    );
    cachedAvifSupport = Boolean(blob && blob.type === 'image/avif');
    return cachedAvifSupport;
  } catch {
    cachedAvifSupport = false;
    return false;
  }
}

export function getFormatMeta(format: OutputFormat): FormatMeta {
  return FORMAT_CATALOG.find((f) => f.mime === format) ?? FORMAT_CATALOG[0];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 2 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatMimeShort(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'JPEG';
  if (lower.includes('png')) return 'PNG';
  if (lower.includes('webp')) return 'WEBP';
  if (lower.includes('avif')) return 'AVIF';
  if (lower.includes('bmp')) return 'BMP';
  if (lower.includes('icon') || lower.includes('ico')) return 'ICO';
  if (lower.includes('gif')) return 'GIF';
  if (lower.includes('svg')) return 'SVG';
  return lower.replace('image/', '').toUpperCase() || 'IMG';
}

export function buildOutputFilename(
  originalName: string,
  width: number,
  height: number,
  format: OutputFormat,
  suffix: string,
): string {
  const ext = getFormatMeta(format).extension;
  const dotIndex = originalName.lastIndexOf('.');
  const base = (dotIndex > 0 ? originalName.slice(0, dotIndex) : originalName)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
  const cleanSuffix = suffix.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  const tag = cleanSuffix ? `_${cleanSuffix}` : `_${width}x${height}`;
  return `${base}${tag}.${ext}`;
}

export async function decodeImageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      const dims = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return dims;
    } catch {
      // Fallback to HTMLImageElement below
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(url);
    return { width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image data.'));
    img.src = url;
  });
}

/**
 * Pure TypeScript 24-bit Windows BMP binary encoder.
 * Writes BITMAPFILEHEADER (14 bytes) + BITMAPINFOHEADER (40 bytes) + bottom-up BGR pixel rows.
 */
function encodeCanvasToBmpBlob(canvas: HTMLCanvasElement): Blob {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const width = canvas.width;
  const height = canvas.height;
  const imageData = ctx.getImageData(0, 0, width, height);
  const rgba = imageData.data;

  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelArraySize = rowStride * height;
  const fileSize = 54 + pixelArraySize;

  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPFILEHEADER (14 bytes)
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, 0, true);
  view.setUint32(10, 54, true); // Offset to pixel data

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true); // Header size
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // Positive = bottom-up DIB
  view.setUint16(26, 1, true); // Color planes
  view.setUint16(28, 24, true); // 24-bit RGB
  view.setUint32(30, 0, true); // BI_RGB (no compression)
  view.setUint32(34, pixelArraySize, true);
  view.setInt32(38, 2835, true); // 72 DPI horizontal
  view.setInt32(42, 2835, true); // 72 DPI vertical
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

  // Pixel data (bottom-to-top, BGR order)
  for (let y = 0; y < height; y++) {
    const srcRow = height - 1 - y;
    const dstOffset = 54 + y * rowStride;
    for (let x = 0; x < width; x++) {
      const srcIdx = (srcRow * width + x) * 4;
      const dstIdx = dstOffset + x * 3;
      bytes[dstIdx] = rgba[srcIdx + 2]; // B
      bytes[dstIdx + 1] = rgba[srcIdx + 1]; // G
      bytes[dstIdx + 2] = rgba[srcIdx]; // R
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

/**
 * Pure TypeScript ICO binary encoder wrapping PNG payload inside a valid ICONDIR + ICONDIRENTRY.
 * Per ICO spec, dimensions > 256 are clamped to 256 px (encoded as 0 in the 1-byte header field).
 */
async function encodeCanvasToIcoBlob(sourceCanvas: HTMLCanvasElement): Promise<Blob> {
  const maxDim = 256;
  let canvas = sourceCanvas;
  if (sourceCanvas.width > maxDim || sourceCanvas.height > maxDim) {
    const scale = Math.min(maxDim / sourceCanvas.width, maxDim / sourceCanvas.height);
    const clampedW = Math.max(1, Math.round(sourceCanvas.width * scale));
    const clampedH = Math.max(1, Math.round(sourceCanvas.height * scale));
    const resized = document.createElement('canvas');
    resized.width = clampedW;
    resized.height = clampedH;
    const rCtx = resized.getContext('2d');
    if (rCtx) {
      rCtx.imageSmoothingEnabled = true;
      rCtx.imageSmoothingQuality = 'high';
      rCtx.drawImage(sourceCanvas, 0, 0, clampedW, clampedH);
    }
    canvas = resized;
  }

  const pngBlob = await canvasToNativeBlob(canvas, 'image/png', 1);
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());

  const headerSize = 22; // 6-byte ICONDIR + 16-byte ICONDIRENTRY
  const buffer = new ArrayBuffer(headerSize + pngBytes.byteLength);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  // ICONDIR (6 bytes)
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // Type: 1 = ICO
  view.setUint16(4, 1, true); // Image count: 1

  // ICONDIRENTRY (16 bytes)
  view.setUint8(6, canvas.width >= 256 ? 0 : canvas.width);
  view.setUint8(7, canvas.height >= 256 ? 0 : canvas.height);
  view.setUint8(8, 0); // Color palette
  view.setUint8(9, 0); // Reserved
  view.setUint16(10, 1, true); // Color planes
  view.setUint16(12, 32, true); // Bits per pixel
  view.setUint32(14, pngBytes.byteLength, true); // Payload byte size
  view.setUint32(18, headerSize, true); // Offset to PNG bytes

  out.set(pngBytes, headerSize);
  return new Blob([buffer], { type: 'image/x-icon' });
}

function canvasToNativeBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser failed to encode ${mime}.`));
          return;
        }
        resolve(blob);
      },
      mime,
      quality,
    );
  });
}

async function encodeCanvas(
  canvas: HTMLCanvasElement,
  format: OutputFormat,
  quality01: number,
): Promise<Blob> {
  if (format === 'image/bmp') {
    return encodeCanvasToBmpBlob(canvas);
  }
  if (format === 'image/x-icon') {
    return encodeCanvasToIcoBlob(canvas);
  }
  return canvasToNativeBlob(canvas, format, quality01);
}

export function computeTargetDimensions(
  origW: number,
  origH: number,
  settings: ProcessSettings,
): { canvasW: number; canvasH: number; drawX: number; drawY: number; drawW: number; drawH: number } {
  const safeOrigW = Math.max(1, origW);
  const safeOrigH = Math.max(1, origH);

  let targetW = safeOrigW;
  let targetH = safeOrigH;

  if (settings.resizeMode === 'static') {
    const reqW = Math.max(1, Math.min(8192, Math.round(settings.width || safeOrigW)));
    const reqH = Math.max(1, Math.min(8192, Math.round(settings.height || safeOrigH)));

    if (settings.fitMode === 'exact') {
      return { canvasW: reqW, canvasH: reqH, drawX: 0, drawY: 0, drawW: reqW, drawH: reqH };
    }

    if (settings.fitMode === 'cover') {
      const scale = Math.max(reqW / safeOrigW, reqH / safeOrigH);
      const drawW = Math.round(safeOrigW * scale);
      const drawH = Math.round(safeOrigH * scale);
      const drawX = Math.round((reqW - drawW) / 2);
      const drawY = Math.round((reqH - drawH) / 2);
      return { canvasW: reqW, canvasH: reqH, drawX, drawY, drawW, drawH };
    }

    // fitMode === 'contain'
    const scale = Math.min(reqW / safeOrigW, reqH / safeOrigH);
    const drawW = Math.max(1, Math.round(safeOrigW * scale));
    const drawH = Math.max(1, Math.round(safeOrigH * scale));
    if (settings.padBackground) {
      const drawX = Math.round((reqW - drawW) / 2);
      const drawY = Math.round((reqH - drawH) / 2);
      return { canvasW: reqW, canvasH: reqH, drawX, drawY, drawW, drawH };
    }
    return { canvasW: drawW, canvasH: drawH, drawX: 0, drawY: 0, drawW, drawH };
  }

  // Dynamic mode
  if (settings.dynamicStrategy === 'percentage') {
    const factor = Math.max(0.05, Math.min(4, (settings.scalePercent || 100) / 100));
    targetW = Math.max(1, Math.min(8192, Math.round(safeOrigW * factor)));
    targetH = Math.max(1, Math.min(8192, Math.round(safeOrigH * factor)));
    return { canvasW: targetW, canvasH: targetH, drawX: 0, drawY: 0, drawW: targetW, drawH: targetH };
  }

  // Dynamic max-bounds
  const maxW = Math.max(1, Math.min(8192, Math.round(settings.maxWidth || safeOrigW)));
  const maxH = Math.max(1, Math.min(8192, Math.round(settings.maxHeight || safeOrigH)));
  let scale = Math.min(maxW / safeOrigW, maxH / safeOrigH);
  if (!settings.allowUpscale) {
    scale = Math.min(1, scale);
  }
  targetW = Math.max(1, Math.round(safeOrigW * scale));
  targetH = Math.max(1, Math.round(safeOrigH * scale));
  return { canvasW: targetW, canvasH: targetH, drawX: 0, drawY: 0, drawW: targetW, drawH: targetH };
}

function renderToCanvas(
  source: CanvasImageSource,
  dims: { canvasW: number; canvasH: number; drawX: number; drawY: number; drawW: number; drawH: number },
  settings: ProcessSettings,
  scaleMultiplier = 1,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const finalCanvasW = Math.max(1, Math.round(dims.canvasW * scaleMultiplier));
  const finalCanvasH = Math.max(1, Math.round(dims.canvasH * scaleMultiplier));
  canvas.width = finalCanvasW;
  canvas.height = finalCanvasH;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize 2D rendering context.');

  const formatMeta = getFormatMeta(settings.format);
  if (!formatMeta.supportsAlpha || (settings.resizeMode === 'static' && settings.fitMode === 'contain' && settings.padBackground)) {
    ctx.fillStyle = settings.matteColor || '#FFFFFF';
    ctx.fillRect(0, 0, finalCanvasW, finalCanvasH);
  }

  if (settings.resampling === 'pixelated') {
    ctx.imageSmoothingEnabled = false;
  } else {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }

  ctx.drawImage(
    source,
    Math.round(dims.drawX * scaleMultiplier),
    Math.round(dims.drawY * scaleMultiplier),
    Math.max(1, Math.round(dims.drawW * scaleMultiplier)),
    Math.max(1, Math.round(dims.drawH * scaleMultiplier)),
  );

  return canvas;
}

export async function processImageBlob(
  originalBlob: Blob,
  origWidth: number,
  origHeight: number,
  settings: ProcessSettings,
): Promise<ProcessedResult> {
  const start = performance.now();

  let source: ImageBitmap | HTMLImageElement;
  let shouldCloseBitmap = false;
  let tempUrl: string | null = null;

  if (typeof createImageBitmap === 'function') {
    try {
      source = await createImageBitmap(originalBlob);
      shouldCloseBitmap = true;
    } catch {
      tempUrl = URL.createObjectURL(originalBlob);
      source = await loadHtmlImage(tempUrl);
    }
  } else {
    tempUrl = URL.createObjectURL(originalBlob);
    source = await loadHtmlImage(tempUrl);
  }

  try {
    const dims = computeTargetDimensions(origWidth, origHeight, settings);
    // Clamp ICO up to 256px cleanly upfront so reported dimensions match exact ICO dimensions
    if (settings.format === 'image/x-icon' && (dims.canvasW > 256 || dims.canvasH > 256)) {
      const icoScale = Math.min(256 / dims.canvasW, 256 / dims.canvasH);
      dims.canvasW = Math.max(1, Math.round(dims.canvasW * icoScale));
      dims.canvasH = Math.max(1, Math.round(dims.canvasH * icoScale));
      dims.drawW = Math.max(1, Math.round(dims.drawW * icoScale));
      dims.drawH = Math.max(1, Math.round(dims.drawH * icoScale));
      dims.drawX = Math.round(dims.drawX * icoScale);
      dims.drawY = Math.round(dims.drawY * icoScale);
    }

    const formatMeta = getFormatMeta(settings.format);

    if (settings.compressionMode === 'quality') {
      const canvas = renderToCanvas(source, dims, settings, 1);
      const q = Math.max(0.01, Math.min(1, settings.quality / 100));
      const blob = await encodeCanvas(canvas, settings.format, q);
      const objectUrl = URL.createObjectURL(blob);
      return {
        blob,
        objectUrl,
        width: canvas.width,
        height: canvas.height,
        sizeBytes: blob.size,
        format: settings.format,
        appliedQuality: formatMeta.supportsQuality ? Math.round(q * 100) : 100,
        reachedTarget: true,
        durationMs: Math.round(performance.now() - start),
      };
    }

    // Dynamic Target File Size Mode (binary search over quality + optional progressive downscale)
    const targetBytes = Math.max(4 * 1024, Math.round((settings.targetSizeKB || 150) * 1024));
    let scaleMultiplier = 1;
    let bestBlob: Blob | null = null;
    let bestCanvasW = dims.canvasW;
    let bestCanvasH = dims.canvasH;
    let bestQuality = 92;
    let reachedTarget = false;

    const maxScalePasses = settings.autoDownscaleForTarget ? 7 : 1;

    for (let pass = 0; pass < maxScalePasses; pass++) {
      const canvas = renderToCanvas(source, dims, settings, scaleMultiplier);

      if (formatMeta.supportsQuality) {
        // Check highest quality first
        const highBlob = await encodeCanvas(canvas, settings.format, 0.94);
        if (highBlob.size <= targetBytes) {
          bestBlob = highBlob;
          bestCanvasW = canvas.width;
          bestCanvasH = canvas.height;
          bestQuality = 94;
          reachedTarget = true;
          break;
        }

        // Check lowest usable quality
        const lowBlob = await encodeCanvas(canvas, settings.format, 0.08);
        if (lowBlob.size <= targetBytes) {
          // Binary search between 0.08 and 0.94 for maximum fidelity under targetBytes
          let low = 0.08;
          let high = 0.94;
          let candidate = lowBlob;
          let candidateQ = low;

          for (let i = 0; i < 7; i++) {
            const mid = (low + high) / 2;
            const probe = await encodeCanvas(canvas, settings.format, mid);
            if (probe.size <= targetBytes) {
              candidate = probe;
              candidateQ = mid;
              low = mid;
            } else {
              high = mid;
            }
          }

          bestBlob = candidate;
          bestCanvasW = canvas.width;
          bestCanvasH = canvas.height;
          bestQuality = Math.round(candidateQ * 100);
          reachedTarget = true;
          break;
        }

        // Even at lowest quality, size > targetBytes -> store best so far and downscale if allowed
        bestBlob = lowBlob;
        bestCanvasW = canvas.width;
        bestCanvasH = canvas.height;
        bestQuality = 8;
      } else {
        // Lossless formats (PNG, BMP, ICO) optimize file size via dimension reduction
        const blob = await encodeCanvas(canvas, settings.format, 1);
        bestBlob = blob;
        bestCanvasW = canvas.width;
        bestCanvasH = canvas.height;
        bestQuality = 100;
        if (blob.size <= targetBytes) {
          reachedTarget = true;
          break;
        }
      }

      if (!settings.autoDownscaleForTarget) break;

      // Estimate next scale factor cleanly based on byte ratio
      const ratio = bestBlob ? Math.sqrt(targetBytes / bestBlob.size) : 0.78;
      scaleMultiplier = Math.max(0.12, scaleMultiplier * Math.min(0.84, Math.max(0.45, ratio * 0.94)));
      if (dims.canvasW * scaleMultiplier < 32 && dims.canvasH * scaleMultiplier < 32) {
        break;
      }
    }

    if (!bestBlob) {
      throw new Error('Failed to generate optimized output image.');
    }

    const objectUrl = URL.createObjectURL(bestBlob);
    return {
      blob: bestBlob,
      objectUrl,
      width: bestCanvasW,
      height: bestCanvasH,
      sizeBytes: bestBlob.size,
      format: settings.format,
      appliedQuality: bestQuality,
      reachedTarget,
      durationMs: Math.round(performance.now() - start),
    };
  } finally {
    if (shouldCloseBitmap && 'close' in source) {
      source.close();
    }
    if (tempUrl) {
      URL.revokeObjectURL(tempUrl);
    }
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadBatchAsZip(
  items: ImageItem[],
  settings: ProcessSettings,
): Promise<void> {
  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const item of items) {
    const res = item.result;
    if (!res) continue;
    let fname = buildOutputFilename(
      item.name,
      res.width,
      res.height,
      res.format,
      settings.filenameSuffix,
    );
    const count = usedNames.get(fname) || 0;
    if (count > 0) {
      const dot = fname.lastIndexOf('.');
      fname = `${fname.slice(0, dot)}_${count + 1}${fname.slice(dot)}`;
    }
    usedNames.set(fname, count + 1);
    zip.file(fname, res.blob);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(zipBlob, `pixelpress_batch_${items.length}_images.zip`);
}

export function encodeSettingsToQuery(settings: ProcessSettings, remoteUrl?: string): string {
  const params = new URLSearchParams();
  params.set('mode', settings.resizeMode);
  if (settings.resizeMode === 'static') {
    params.set('w', String(settings.width));
    params.set('h', String(settings.height));
    params.set('fit', settings.fitMode);
  } else {
    params.set('dyn', settings.dynamicStrategy);
    if (settings.dynamicStrategy === 'percentage') {
      params.set('scale', String(settings.scalePercent));
    } else {
      params.set('maxW', String(settings.maxWidth));
      params.set('maxH', String(settings.maxHeight));
    }
  }
  params.set('format', getFormatMeta(settings.format).extension);
  if (settings.compressionMode === 'target-size') {
    params.set('targetKb', String(settings.targetSizeKB));
  } else {
    params.set('q', String(settings.quality));
  }
  if (remoteUrl && remoteUrl.trim()) {
    params.set('url', remoteUrl.trim());
  }
  return params.toString();
}

export function parseSettingsFromQuery(search: string): {
  patch: Partial<ProcessSettings>;
  remoteUrl?: string;
} {
  const params = new URLSearchParams(search);
  const patch: Partial<ProcessSettings> = {};

  const mode = params.get('mode');
  if (mode === 'static' || mode === 'dynamic') {
    patch.resizeMode = mode;
  }

  const w = Number(params.get('w'));
  if (Number.isFinite(w) && w >= 1 && w <= 8192) patch.width = Math.round(w);

  const h = Number(params.get('h'));
  if (Number.isFinite(h) && h >= 1 && h <= 8192) patch.height = Math.round(h);

  const fit = params.get('fit');
  if (fit === 'contain' || fit === 'cover' || fit === 'exact') patch.fitMode = fit;

  const dyn = params.get('dyn');
  if (dyn === 'percentage' || dyn === 'max-bounds') patch.dynamicStrategy = dyn;

  const scale = Number(params.get('scale'));
  if (Number.isFinite(scale) && scale >= 5 && scale <= 400) patch.scalePercent = Math.round(scale);

  const maxW = Number(params.get('maxW'));
  if (Number.isFinite(maxW) && maxW >= 1 && maxW <= 8192) patch.maxWidth = Math.round(maxW);

  const maxH = Number(params.get('maxH'));
  if (Number.isFinite(maxH) && maxH >= 1 && maxH <= 8192) patch.maxHeight = Math.round(maxH);

  const fmt = params.get('format')?.toLowerCase();
  if (fmt) {
    const found = FORMAT_CATALOG.find(
      (f) => f.extension === fmt || (fmt === 'jpeg' && f.extension === 'jpg'),
    );
    if (found) patch.format = found.mime;
  }

  const targetKb = Number(params.get('targetKb'));
  if (Number.isFinite(targetKb) && targetKb >= 5 && targetKb <= 20000) {
    patch.compressionMode = 'target-size';
    patch.targetSizeKB = Math.round(targetKb);
  } else {
    const q = Number(params.get('q'));
    if (Number.isFinite(q) && q >= 1 && q <= 100) {
      patch.compressionMode = 'quality';
      patch.quality = Math.round(q);
    }
  }

  const remoteUrl = params.get('url')?.trim() || undefined;
  return { patch, remoteUrl };
}
