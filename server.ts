import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_REMOTE_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB

interface StoredPreset {
  id: string;
  name: string;
  category: string;
  description: string;
  settings: Record<string, unknown>;
  createdAt: string;
}

// In-memory dynamic preset store (mirrored with client localStorage for static offline parity)
const customPresets = new Map<string, StoredPreset>();

function isPrivateOrRestrictedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }

  // Block private IPv4 ranges & cloud metadata IPs
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health & dynamic runtime capability probe
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      runtime: 'dynamic',
      capabilities: ['remote-url-proxy', 'preset-sync', 'static-client-fallback'],
    });
  });

  // Dynamic remote image fetch proxy (bypasses browser CORS safely with SSRF & size guards)
  app.get('/api/fetch-image', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing required url query parameter.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid URL format.' });
      return;
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      res.status(400).json({ error: 'Only HTTP and HTTPS image URLs are allowed.' });
      return;
    }

    if (isPrivateOrRestrictedHost(parsed.hostname)) {
      res.status(403).json({ error: 'Restricted or private network hosts are not allowed.' });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const upstream = await fetch(parsed.toString(), {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent': 'PixelPress-ImageStudio/1.0',
          Accept: 'image/*,*/*;q=0.8',
        },
      });

      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).json({
          error: `Remote host returned HTTP ${upstream.status}.`,
        });
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!contentType.startsWith('image/')) {
        res.status(415).json({
          error: `URL did not return an image (received ${contentType || 'unknown'}).`,
        });
        return;
      }

      const declaredLength = Number(upstream.headers.get('content-length') || '0');
      if (declaredLength > MAX_REMOTE_IMAGE_BYTES) {
        res.status(413).json({ error: 'Remote image exceeds the 20 MB safety limit.' });
        return;
      }

      const arrayBuffer = await upstream.arrayBuffer();
      if (arrayBuffer.byteLength > MAX_REMOTE_IMAGE_BYTES) {
        res.status(413).json({ error: 'Remote image exceeds the 20 MB safety limit.' });
        return;
      }

      const pathSegments = parsed.pathname.split('/').filter(Boolean);
      const rawName = pathSegments[pathSegments.length - 1] || 'remote-image';
      const safeFilename = decodeURIComponent(rawName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);

      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Image-Filename', safeFilename);
      res.setHeader('Cache-Control', 'no-store');
      res.send(Buffer.from(arrayBuffer));
    } catch (err) {
      clearTimeout(timeout);
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? 'Timed out while fetching the remote image.'
          : 'Unable to fetch remote image from the provided URL.';
      res.status(502).json({ error: message });
    }
  });

  // Dynamic presets API
  app.get('/api/presets', (_req, res) => {
    res.json({ presets: Array.from(customPresets.values()) });
  });

  app.post('/api/presets', (req, res) => {
    const body = req.body as Partial<StoredPreset> | null;
    if (!body || typeof body.name !== 'string' || !body.name.trim() || !body.settings) {
      res.status(400).json({ error: 'Preset requires a name and settings object.' });
      return;
    }

    const id =
      typeof body.id === 'string' && body.id.trim()
        ? body.id.trim().slice(0, 64)
        : `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const preset: StoredPreset = {
      id,
      name: body.name.trim().slice(0, 80),
      category: typeof body.category === 'string' ? body.category.trim().slice(0, 40) : 'Custom',
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 180) : '',
      settings: body.settings,
      createdAt: new Date().toISOString(),
    };

    customPresets.set(id, preset);
    res.status(201).json({ preset });
  });

  app.delete('/api/presets/:id', (req, res) => {
    const id = req.params.id;
    const deleted = customPresets.delete(id);
    if (!deleted) {
      res.status(404).json({ error: 'Preset not found.' });
      return;
    }
    res.json({ deleted: true, id });
  });

  // Mount Vite dev server in development or serve built dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PixelPress server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
