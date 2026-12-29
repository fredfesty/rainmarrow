// Packs all baked models into one compressed blob (see src/gfx/assets.js for the reader).
import { readdirSync, readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode, registry } from './bake.mjs';
import { encodeMesh } from '../src/gfx/meshcodec.js';
const HERE = dirname(fileURLToPath(import.meta.url)), C = join(HERE, '../assets/cache');
export async function pack(quiet) {
  const reg = await registry(), names = readdirSync(C).filter(f => f.endsWith('.bin')).map(f => f.slice(0, -4)).filter(n => reg[n]), head = [], groups = []; let tris = 0; const rows = [];
  for (const nm of names) {
    const m = decode(readFileSync(join(C, nm + '.bin'))), S = [0, 1, 2].map(a => (m.bb[a + 3] - m.bb[a]) / 8191), e = encodeMesh(m, S);
    if (m.slice) { const d = m.slice.d, o = new Uint8Array(d.length); let p = 0; d.forEach((v, i) => { o[i] = (v - p) & 255; p = v; }); e.streams.push(o); }
    e.streams.forEach((b, i) => (groups[i] = groups[i] || []).push(b)); const sl = m.slice && { x0: +m.slice.x0.toFixed(4), y0: +m.slice.y0.toFixed(4), w: m.slice.w, h: m.slice.h, r: m.slice.r };
    head.push({ name: nm, t: e.tris, v: e.verts, bb: m.bb.map(v => +v.toFixed(5)), tex: m.tex, pal: m.palette, sl, l: e.streams.map(b => b.length) }); tris += e.tris; rows.push([nm, e.tris, e.verts, deflateRawSync(Buffer.concat(e.streams.map(b => Buffer.from(b)))).length]);
  }
  const H = Buffer.from(JSON.stringify(head)), L = Buffer.alloc(4); L.writeUInt32LE(H.length); const raw = Buffer.concat([L, H, ...groups.flat().map(b => Buffer.from(b))]), z = deflateRawSync(raw, { level: 9 });
  if (!quiet) { console.log(`${names.length} models, ${tris} tris, raw ${(raw.length / 1e6).toFixed(2)} MB, packed ${(z.length / 1e6).toFixed(2)} MB (${(z.length / tris).toFixed(1)} bytes/tri)`); if (process.argv.includes('--list')) for (const r of rows.sort((a, b) => b[3] - a[3])) console.log('  ' + r[0].padEnd(14), String(r[1]).padStart(7), 'tris', String(r[2]).padStart(7), 'verts', (r[3] / 1024).toFixed(0).padStart(6), 'KB'); } return { z, rows };
}
