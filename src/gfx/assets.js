// Unpacks the baked model blob (see tools/pack.mjs for the writer).
import { decodeMesh } from './meshcodec.js';
export async function inflate(b64) {
  const s = atob(b64.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}
export function header(raw) { const hl = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl))), at: 4 + hl }; }
export function unpack(raw, only = null) { const g = steps(raw, only); let r; do r = g.next(); while (!r.done); return r.value; }
export async function unpackSlowly(raw, tick) { const g = steps(raw, null); let t = performance.now(), n = 0; for (; ;) { const r = g.next(); if (r.done) return r.value; n++; if (performance.now() - t > 9) { await tick(n); t = performance.now(); } } }
function* steps(raw, only) {
  const { head, at } = header(raw); let o = at; const ns = Math.max(...head.map(m => m.l.length)); for (const m of head) m.s = []; for (let g = 0; g < ns; g++) for (const m of head) if (g < m.l.length) { m.s[g] = raw.subarray(o, o + m.l[g]); o += m.l[g]; }
  for (const m of head) {
    if (m.sl) { const d = new Int8Array(m.sl.w * m.sl.h), b = m.s[11]; let p = 0; for (let i = 0; i < d.length; i++) { p = (p + b[i]) & 255; d[i] = p; } m.slice = Object.assign({ d }, m.sl); }
    if (only === 'slices') continue; const S = [0, 1, 2].map(a => (m.bb[a + 3] - m.bb[a]) / 8191), q = decodeMesh(m.s, m.t, m.v, S), n = m.n = m.v; m.m = m.t * 3; m.idx = q.idx; m.nrm = q.nrm; m.pos = q.pos; for (let i = 0; i < m.pos.length; i++) m.pos[i] = Math.round(q.pos[i] * 65535 / 8191);
    const col = m.col = new Uint8Array(n * 4), par = m.par = new Uint8Array(n * 4), P = m.pal.map(p => [p[0], p[1], p[2], Math.round(Math.min(1, p[3]) * 255), Math.round(Math.min(1, p[4]) * 255), Math.round(Math.sqrt(Math.min(1, p[5] / 16)) * 255), p[6]]);
    for (let i = 0; i < n; i++) { const p = P[q.pal[i]], w = q.va[i] / 255 * 2.5, a = i * 4; col[a] = Math.sqrt(Math.min(1, p[0] * w)) * 255; col[a + 1] = Math.sqrt(Math.min(1, p[1] * w)) * 255; col[a + 2] = Math.sqrt(Math.min(1, p[2] * w)) * 255; col[a + 3] = q.ao[i]; par[a] = p[3]; par[a + 1] = p[4]; par[a + 2] = p[5]; par[a + 3] = p[6]; } m.s = null; yield 0;
  }
  return head;
}
