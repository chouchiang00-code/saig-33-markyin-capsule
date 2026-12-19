/**
 * Mark 印 | v1. No framework or database dependencies. Requires Node.js 20.10+.
 * No request logs, no static directory service, no account or public index.
 */
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readFile, mkdir, writeFile, unlink, readdir } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';

const home = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf('--' + name);
  if (i === -1) return fallback;
  if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error('Missing value for --' + name);
  return args[i + 1];
};
const port = Number(option('port', 8033));
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid port');
const data = option('data', 'vault');
if (!/^[a-zA-Z0-9_-]+([/\\][a-zA-Z0-9_-]+)*$/.test(data) || /^(web|tests|evidence|screenshots)(?:[/\\]|$)/i.test(data)) {
  throw new Error('Choose a relative data directory, e.g. vault or work/run01');
}
const root = path.resolve(home, data);
const localURL = 'http://127.0.0.1:' + port;
const allowed = new Map([[new URL(localURL).host, localURL], ['localhost:' + port, 'http://localhost:' + port]]);
if (process.env.MARK_ORIGIN) {
  const publicOrigin = new URL(process.env.MARK_ORIGIN);
  if (publicOrigin.protocol !== 'https:' || publicOrigin.origin !== process.env.MARK_ORIGIN || allowed.has(publicOrigin.host)) {
    throw new Error('MARK_ORIGIN must be an approved HTTPS origin without a path or trailing slash');
  }
  allowed.set(publicOrigin.host, publicOrigin.origin);
}
const ID = /^[A-Za-z0-9_-]{32}$/;
const inVault = (demo, id) => {
  if (!ID.test(id)) throw new Error('Invalid id');
  return path.join(root, demo ? 'demo' : 'private', id + '.json');
};

if (args.includes('--reset-demo')) {
  let count = 0;
  const dir = path.join(root, 'demo');
  const files = await readdir(dir, { withFileTypes: true }).catch(err => {
    if (err.code === 'ENOENT') return [];
    throw err;
  });
  for (const item of files) {
    if (item.isFile() && /^[A-Za-z0-9_-]{32}\.json$/.test(item.name)) {
      await unlink(inVault(true, item.name.slice(0, -5)));
      count++;
    }
  }
  console.log('Demo envelopes cleared: ' + count + '. Private vault unchanged.');
  process.exit(0);
}

const resources = new Map();
for (const [name, type] of Object.entries({
  'index.html': 'text/html', 'style.css': 'text/css', 'app.mjs': 'text/javascript',
  'collections.mjs': 'text/javascript', 'sleeve.mjs': 'text/javascript', 'qr.mjs': 'text/javascript',
  'collection.css': 'text/css',
  'art.mjs': 'text/javascript', 'reply.mjs': 'text/javascript', 'box.mjs': 'text/javascript',
  'mark.svg': 'image/svg+xml'
})) {
  resources.set('/' + name, [type + '; charset=utf-8', await readFile(path.join(home, 'web', name))]);
}

const headers = {
  'Cache-Control': 'no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-DNS-Prefetch-Control': 'off',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'"
};
function send(res, code, body = {}, type = 'application/json; charset=utf-8') {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  res.writeHead(code, { ...headers, 'Content-Type': type, 'Content-Length': buf.length });
  res.end(buf);
}
const fail = (res, code) => send(res, code, { ok: false });
const base64url = (x, size) => typeof x === 'string' && /^[a-zA-Z0-9_-]+$/.test(x)
  && Buffer.from(x, 'base64url').length === size && Buffer.from(x, 'base64url').toString('base64url') === x;
function validBox(b) {
  return b && Object.keys(b).sort().join() === 'box,iv,revoke,salt,v' && b.v === 1 &&
    base64url(b.salt, 16) && base64url(b.iv, 12) && base64url(b.box, 24576 + 16) && base64url(b.revoke, 32);
}
async function bodyOf(req) {
  const len = Number(req.headers['content-length']);
  if (!Number.isInteger(len) || len <= 0 || len > 34000 || !/^application\/json(?:;.*)?$/i.test(req.headers['content-type'] || '')) return null;
  let text = '';
  for await (const b of req) {
    if (text.length + b.length > 34000) return null;
    text += b.toString('utf8');
  }
  try {
    const payload = JSON.parse(text);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
    return payload;
  } catch {
    return null;
  }
}

async function handle(req, res) {
  const expectedOrigin = allowed.get(req.headers.host);
  if (!expectedOrigin || (req.headers.origin && expectedOrigin !== req.headers.origin)) return fail(res, 403);
  const url = req.url || '';
  const method = req.method;
  const readOnly = method === 'GET' || method === 'HEAD';
  if (readOnly) {
    const view = /^\/(?:demo\/?)?$/.test(url) || /^\/(?:demo\/)?c\/[A-Za-z0-9_-]{32}$/.test(url);
    const page = resources.get(view ? '/index.html' : url);
    if (page) return send(res, 200, page[1], page[0]);
  }
  const route = /^\/api\/(demo\/)?c\/([A-Za-z0-9_-]{32})$/.exec(url);
  if (!route) return fail(res, 404);
  if (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(req.headers['sec-fetch-site'])) return fail(res, 403);
  if (!readOnly && req.headers.origin !== expectedOrigin) return fail(res, 403);
  const file = inVault(Boolean(route[1]), route[2]);
  if (method === 'POST') {
    const b = await bodyOf(req);
    if (!validBox(b)) return fail(res, 400);
    const encoded = JSON.stringify({ v: 1, salt: b.salt, iv: b.iv, box: b.box, revoke: b.revoke });
    await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    try {
      await writeFile(file, encoded, { flag: 'wx', mode: 0o600, flush: true });
      return send(res, 201, { ok: true });
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      if (await readFile(file, 'utf8') === encoded) return send(res, 200, { ok: true });
      return fail(res, 409);
    }
  }
  if (!readOnly && method !== 'DELETE') return fail(res, 405);
  const saved = JSON.parse(await readFile(file, 'utf8'));
  if (!validBox(saved)) return fail(res, 500);
  if (readOnly) {
    const { v, salt, iv, box } = saved;
    return send(res, 200, { v, salt, iv, box });
  }
  const body = await bodyOf(req);
  if (!body || Object.keys(body).join() !== 'token' || !base64url(body.token, 32)) return fail(res, 403);
  const hash = createHash('sha256').update(Buffer.from(body.token, 'base64url')).digest();
  if (!timingSafeEqual(hash, Buffer.from(saved.revoke, 'base64url'))) return fail(res, 403);
  await unlink(file);
  return send(res, 200, { ok: true });
}

const server = http.createServer({ requestTimeout: 10000, headersTimeout: 9000 }, (req, res) => {
  handle(req, res).catch(e => {
    if (!res.writableEnded && !res.headersSent) fail(res, e.code === 'ENOENT' ? 404 : 500);
  });
});
server.on('clientError', (_, socket) => socket.destroy());
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? 'Port already in use. Try node server.mjs --port 8133' : 'Server could not start.');
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log('Mark | ' + localURL + '/  |  Ctrl+C to stop');
  if (args.includes('--open') && !args.includes('--no-open') && process.env.MARK_NO_OPEN !== '1' && process.platform === 'win32') {
    const app = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', localURL + '/'], { windowsHide: true, detached: true, stdio: 'ignore' });
    app.on('error', () => console.log('Open the URL above in Chrome or Edge.'));
    app.unref();
  }
});

