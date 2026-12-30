import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 5173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webm': 'video/webm'
};

function safeResolve(urlPath) {
  const cleanUrl = decodeURIComponent(urlPath.split('?')[0]);
  const relativePath = cleanUrl === '/' ? '/index.html' : cleanUrl;
  const resolved = path.normalize(path.join(__dirname, relativePath));
  if (!resolved.startsWith(__dirname)) return null;
  return resolved;
}

const server = http.createServer((req, res) => {
  const reqUrl = req.url || '/';

  // Service worker must be served from root scope cleanly
  if (reqUrl.startsWith('/sw.js')) {
    const swPath = path.join(__dirname, 'public', 'sw.js');
    fs.readFile(swPath, (err, content) => {
      if (err) {
        res.writeHead(404);
        res.end('Service worker not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Service-Worker-Allowed': '/',
        'Cache-Control': 'no-cache'
      });
      res.end(content);
    });
    return;
  }

  let filePath = safeResolve(reqUrl);
  if (!filePath) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback to index.html for SPA routes (if no file extension)
      if (!path.extname(reqUrl)) {
        filePath = path.join(__dirname, 'index.html');
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Not found: ${reqUrl}`);
        return;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType =
      filePath.endsWith('manifest.json')
        ? 'application/manifest+json; charset=utf-8'
        : MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Internal Server Error');
        return;
      }
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
        'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self)'
      });
      res.end(data);
    });
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('');
  console.log('====================================================');
  console.log('  SafeGuard SOS Prototype Server Running!');
  console.log(`  Open in browser: http://localhost:${PORT}`);
  console.log('  Prototype only: NO 100 / 112 numbers connected.');
  console.log('  Press Ctrl+C to stop.');
  console.log('====================================================');
  console.log('');
});
