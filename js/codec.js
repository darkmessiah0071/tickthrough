// Tickthrough 1.1.1: compact text encoding for sync and share links.
(function (root) {
  'use strict';
  const TT = (root.TT = root.TT || {});
  const MAX = 4 * 1024 * 1024; // refuses oversized data from links or sync
  async function pipe(bytes, stream) {
    const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
    const parts = []; let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX) { reader.cancel().catch(() => {}); throw new Error('Too large'); }
      parts.push(value);
    }
    const out = new Uint8Array(size); let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  async function encode(obj) {
    const b = await pipe(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream('deflate-raw'));
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function decode(text) {
    if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('Not valid');
    const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    const b = Uint8Array.from(s, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(await pipe(b, new DecompressionStream('deflate-raw'))));
  }
  TT.codec = { encode, decode };
})(typeof self !== 'undefined' ? self : globalThis);
