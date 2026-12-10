import http from 'node:http';
import { createReadStream, realpathSync, statSync } from 'node:fs';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';

const root = realpathSync(resolve(process.cwd(), 'dist-web'));

function insideRoot(candidate) {
  const rel = relative(root, candidate);
  return rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel);
}

function existingFile(candidate) {
  try {
    const physical = realpathSync(candidate);
    if (!insideRoot(physical)) return { denied: true };
    return statSync(physical).isFile() ? { path: physical } : {};
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return {};
    return { denied: true };
  }
}
const port = Number(process.env.PORT ?? '3000');

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function safePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent((urlPath || '/').split('?')[0]);
  } catch {
    // Malformed URI encoding is untrusted request data, never a process error.
    return null;
  }
  // Reject separators/drive/ADS syntax not used in the exported Web URLs,
  // including single Windows backslashes and encoded NULs.
  if (decoded.includes('\\') || decoded.includes('\0') || decoded.includes(':')) return null;
  const segments = decoded.split('/').filter(Boolean);
  if (segments.some((segment) => segment === '..')) return null;
  return segments.join('/');
}

const server = http.createServer((req, res) => {
  if (req.url === '/health' || req.url?.startsWith('/health?')) {
    res.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    });
    res.end(JSON.stringify({ status: 'ok', service: 'iron-fit-web' }));
    return;
  }

  const relative = safePath(req.url);
  if (relative === null) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const target = resolve(root, relative || 'index.html');
  if (!insideRoot(target)) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  let file = existingFile(target);
  if (file.denied) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  if (!file.path) file = existingFile(resolve(root, 'index.html'));
  if (file.denied || !file.path) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const candidate = file.path;

  const type = mime[extname(candidate)] ?? 'application/octet-stream';
  res.writeHead(200, {
    'content-type': type,
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'content-security-policy': "default-src 'self'; img-src 'self' data: https:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https: wss:;",
  });
  const stream = createReadStream(candidate);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
});

server.listen(port, '0.0.0.0', () => {
  process.stdout.write(JSON.stringify({ event: 'web_started', port }) + '\n');
});
