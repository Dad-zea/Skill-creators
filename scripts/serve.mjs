// Servidor estático de desarrollo, limitado a loopback y archivos públicos.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 5173;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};
const isPublicPath = (pathname) => pathname === '/index.html' || pathname.startsWith('/assets/') || pathname.startsWith('/src/');

function resolvePublicFile(rawUrl) {
  const rawPath = String(rawUrl || '/').split(/[?#]/, 1)[0];
  if (/%(?:2e|2f|5c|00)/i.test(rawPath) || rawPath.includes('\\')) return null;
  let pathname;
  try { pathname = new URL(rawUrl, `http://${HOST}`).pathname; }
  catch { return null; }
  try { pathname = decodeURIComponent(pathname); }
  catch { return null; }
  if (pathname === '/') pathname = '/index.html';
  if (!isPublicPath(pathname) || pathname.includes('\\') || /[\u0000-\u001f]/.test(pathname)) return null;
  if (pathname.split('/').some((segment) => segment === '.' || segment === '..')) return null;

  const file = resolve(ROOT, `.${pathname}`);
  const fromRoot = relative(ROOT, file);
  if (!fromRoot || fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || resolve(ROOT, fromRoot) !== file) return null;
  return file;
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end('Método no permitido');
    return;
  }
  const file = resolvePublicFile(req.url);
  if (!file) { res.writeHead(404).end('No encontrado'); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    const missing = error?.code === 'ENOENT';
    res.writeHead(missing ? 404 : 500).end(missing ? 'No encontrado' : 'Error interno');
  }
});

server.listen(PORT, HOST, () => console.log(`SkillLab en http://${HOST}:${PORT}`));
