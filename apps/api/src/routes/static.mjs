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
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

export function handleStaticRoute(req, res, pathname, method, { webDir, packagesDir }) {
  if (method !== 'GET' && method !== 'HEAD') return false;

  let baseDir = webDir;
  let targetPath = pathname;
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
    applySecurityHeaders(res, ext === '.html');
    const noCacheExts = new Set(['.html', '.css', '.js', '.mjs']);
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': noCacheExts.has(ext) ? 'no-cache, must-revalidate' : 'public, max-age=3600'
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
