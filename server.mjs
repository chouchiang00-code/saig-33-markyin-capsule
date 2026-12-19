/**
 * Mark 印 | Local SQLite vault. Requires Node.js 22.13+.
 * No request logs, no static directory service, no account or public index.
 */
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { mkdirSync, readFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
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
const encode = b => JSON.stringify({ v: 1, salt: b.salt, iv: b.iv, box: b.box, revoke: b.revoke });

// The browser seals the letter. This database only knows its random address and encrypted envelope.
mkdirSync(root, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(path.join(root, 'capsules.sqlite'));
db.exec('PRAGMA busy_timeout=5000; PRAGMA secure_delete=ON;');
function atomic(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
function legacyBox(file) {
  let b;
  try { b = JSON.parse(readFileSync(file,'utf8')); } catch {}
  if (!validBox(b)) throw Error('旧密文格式异常。已中止导入，请核对原密文目录。');
  return encode(b);
}
// Import the previous file vault once, atomically. Retain originals until explicit revocation.
atomic(() => {
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version === 1) return;
  if (version !== 0) throw Error('请使用对应版本打开密文库。');
  db.exec(`CREATE TABLE capsules (
      demo INTEGER NOT NULL CHECK(demo IN (0,1)),
      id TEXT NOT NULL CHECK(length(id)=32),
      envelope TEXT NOT NULL CHECK(json_valid(envelope)),
      PRIMARY KEY(demo,id)
    ) STRICT, WITHOUT ROWID`);
  const migrate = db.prepare('INSERT INTO capsules(demo,id,envelope) VALUES(?,?,?)');
  for (const demo of [0,1]) {
    const folder = path.join(root, demo ? 'demo' : 'private');
    if (!existsSync(folder)) continue;
    for (const item of readdirSync(folder, {withFileTypes:true})) {
      if (!item.isFile() || !/^[A-Za-z0-9_-]{32}\.json$/.test(item.name)) continue;
      const id = item.name.slice(0,-5);
      migrate.run(demo, id, legacyBox(inVault(demo,id)));
    }
  }
  db.exec('PRAGMA user_version=1');
});
const insert = db.prepare('INSERT INTO capsules(demo,id,envelope) VALUES(?,?,?) ON CONFLICT(demo,id) DO NOTHING');
const get = db.prepare('SELECT envelope FROM capsules WHERE demo=? AND id=?');
const remove = db.prepare('DELETE FROM capsules WHERE demo=? AND id=? AND envelope=?');
function removeMatchingLegacy(demo,id,encoded) {
  const file = inVault(demo,id);
  if (existsSync(file) && legacyBox(file) === encoded) unlinkSync(file);
}
if (args.includes('--reset-demo')) {
  const count = atomic(() => {
    for (const {id,envelope} of db.prepare('SELECT id,envelope FROM capsules WHERE demo=1').iterate()) {
      removeMatchingLegacy(1,id,envelope);
    }
    return db.prepare('DELETE FROM capsules WHERE demo=1').run().changes;
  });
  db.close();
  console.log('Demo envelopes cleared: ' + count + '. Private vault unchanged.');
  process.exit(0);
}
if (args.includes('--init-db')) {
  db.close();
  console.log('SQLite 密文库已就绪。');
  process.exit(0);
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
    if (page) {
      if (view) res.setHeader('X-Mark-Store','sqlite-v1');
      return send(res, 200, page[1], page[0]);
    }
  }
  const route = /^\/api\/(demo\/)?c\/([A-Za-z0-9_-]{32})$/.exec(url);
  if (!route) return fail(res, 404);
  if (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(req.headers['sec-fetch-site'])) return fail(res, 403);
  if (!readOnly && req.headers.origin !== expectedOrigin) return fail(res, 403);
  const demo = route[1] ? 1 : 0, id = route[2];
  if (method === 'POST') {
    const b = await bodyOf(req);
    if (!validBox(b)) return fail(res, 400);
    const encoded = encode(b);
    if (insert.run(demo,id,encoded).changes) return send(res, 201, { ok: true });
    if (get.get(demo,id)?.envelope === encoded) return send(res, 200, { ok: true });
    return fail(res, 409);
  }
  if (!readOnly && method !== 'DELETE') return fail(res, 405);
  const row = get.get(demo,id);
  if (!row) return fail(res, 404);
  const saved = JSON.parse(row.envelope);
  if (!validBox(saved)) return fail(res, 500);
  if (readOnly) {
    const { v, salt, iv, box } = saved;
    return send(res, 200, { v, salt, iv, box });
  }
  const body = await bodyOf(req);
  if (!body || Object.keys(body).join() !== 'token' || !base64url(body.token, 32)) return fail(res, 403);
  const hash = createHash('sha256').update(Buffer.from(body.token, 'base64url')).digest();
  if (!timingSafeEqual(hash, Buffer.from(saved.revoke, 'base64url'))) return fail(res, 403);
  const removed = atomic(() => {
    if (!remove.run(demo,id,row.envelope).changes) return false;
    removeMatchingLegacy(demo,id,row.envelope);
    return true;
  });
  if (!removed) return fail(res, 404);
  return send(res, 200, { ok: true });
}

const server = http.createServer({ requestTimeout: 10000, headersTimeout: 9000 }, (req, res) => {
  handle(req, res).catch(e => {
    if (!res.writableEnded && !res.headersSent) fail(res, e.code === 'ENOENT' ? 404 : 500);
  });
});
server.on('clientError', (_, socket) => socket.destroy());
server.once('close', () => db.close());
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

