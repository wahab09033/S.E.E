import fs from 'node:fs';
import path from 'node:path';
import { applySecurityHeaders, resolveSafeStaticPath } from '../security.mjs';
import { sendJson } from './httpUtils.mjs';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

const CLEAN_HTML_ROUTES = Object.freeze({
  '/privacy': '/privacy.html',
  '/terms': '/terms.html'
});

export function handleStaticRoute(req, res, pathname, method, { webDir, packagesDir }) {
  if (method !== 'GET' && method !== 'HEAD') return false;

  let baseDir = webDir;
  let targetPath = CLEAN_HTML_ROUTES[pathname] || pathname;
  if (pathname.startsWith('/packages/')) {
    baseDir = packagesDir;
    targetPath = pathname.slice('/packages'.length);
  }

  const resolved = resolveSafeStaticPath(baseDir, targetPath);
  if (!resolved) {
    sendJson(res, 403, { ok: false, error: 'Forbidden' });
    return true;
  }

  if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
    const ext = path.extname(resolved).toLowerCase();
    const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);
    applySecurityHeaders(res, ext === '.html', isHttps);
    const noCacheExts = new Set(['.html', '.css', '.js', '.mjs']);
    const isMediaAsset = pathname.startsWith('/assets/');
    const cacheControl = noCacheExts.has(ext)
      ? 'no-cache, must-revalidate'
      : isMediaAsset
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=3600';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': cacheControl
    });
    if (method === 'HEAD') {
      res.end();
      return true;
    }
    fs.createReadStream(resolved).pipe(res);
    return true;
  }

  return false;
}
