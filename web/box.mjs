// The browser is the only place where the letter or passphrase exists in plain text.
// The server receives one fixed-size, immutable envelope and a deletion verifier.
const utf8 = new TextEncoder();
const decode = new TextDecoder('utf-8', { fatal: true });
const CAPACITY = 24576;
export const ITERATIONS = 600000;
const random = n => crypto.getRandomValues(new Uint8Array(n));
export function encode64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode64(s, expectedSize) {
  if (typeof s !== 'string' || s.length > 34000 || !/^[A-Za-z0-9_-]+$/.test(s)) throw new Error('Invalid encoding');
  const out = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  if (out.length !== expectedSize || encode64(out) !== s) throw new Error('Invalid size');
  return out;
}
export function validPassword(phrase) {
  return [...phrase.trim()].length >= 10 && phrase.length <= 128 && new Set(phrase.trim()).size >= 4;
}
async function keyFor(phrase, salt) {
  const input = utf8.encode(phrase);
  const material = await crypto.subtle.importKey('raw', input, 'PBKDF2', false, ['deriveKey']);
  input.fill(0);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
function algorithm(path, iv) {
  if (!/^\/(?:demo\/)?c\/[A-Za-z0-9_-]{32}$/.test(path)) throw new Error('Invalid locator');
  return { name: 'AES-GCM', iv, additionalData: utf8.encode('Mark/v1' + path), tagLength: 128 };
}
export async function seal(letter, phrase, demo) {
  if (!validPassword(phrase)) throw new Error('Weak phrase');
  const path = (demo ? '/demo/c/' : '/c/') + encode64(random(24));
  const salt = random(16), iv = random(12), token = random(32);
  const revoke = await crypto.subtle.digest('SHA-256', token);
  const payload = utf8.encode(JSON.stringify({ ...letter, token: encode64(token) }));
  token.fill(0);
  if (payload.length > CAPACITY - 4) throw new RangeError('Letter too long');
  const padded = new Uint8Array(CAPACITY);
  new DataView(padded.buffer).setUint32(0, payload.length);
  padded.set(payload, 4);
  payload.fill(0);
  try {
    const key = await keyFor(phrase, salt);
    const box = await crypto.subtle.encrypt(algorithm(path, iv), key, padded);
    return { path, body: { v: 1, salt: encode64(salt), iv: encode64(iv), box: encode64(box), revoke: encode64(revoke) } };
  } finally {
    padded.fill(0);
  }
}
export async function unseal(path, body, phrase) {
  if (body.v !== 1) throw new Error('Invalid envelope');
  const salt = decode64(body.salt, 16), iv = decode64(body.iv, 12), box = decode64(body.box, CAPACITY + 16);
  const key = await keyFor(phrase, salt);
  const data = new Uint8Array(await crypto.subtle.decrypt(algorithm(path, iv), key, box));
  try {
    const length = new DataView(data.buffer).getUint32(0);
    if (length > CAPACITY - 4) throw new Error('Invalid data');
    const letter = JSON.parse(decode.decode(data.subarray(4, 4 + length)));
    if (!letter || typeof letter.content !== 'string' || !letter.content.trim() ||
        typeof letter.signature !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(letter.date) ||
        !['river', 'window', 'stars'].includes(letter.art)) throw new Error('Invalid data');
    decode64(letter.token, 32);
    if (letter.series !== undefined && !['phoenix','sword','cup'].includes(letter.series)) throw new Error('Invalid series');
    if (letter.journey !== undefined && !['before','during','after'].includes(letter.journey)) throw new Error('Invalid journey');
    return letter;
  } finally {
    data.fill(0);
  }
}

// NFC Forum well-known URI record. Prefix 00 leaves the URL byte-for-byte intact.
export function ndefURI(url) {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol) || u.search || u.hash || u.username || u.password ||
      !/^\/(?:demo\/)?c\/[A-Za-z0-9_-]{32}$/.test(u.pathname)) throw new Error('Expected an entry URL');
  const uri = utf8.encode(u.href);
  const n = uri.length + 1;
  const header = n <= 255 ? [0xd1, 0x01, n, 0x55, 0x00] : [0xc1, 0x01, n >>> 24, n >>> 16, n >>> 8, n, 0x55, 0x00];
  return Uint8Array.from([...header, ...uri]);
}

