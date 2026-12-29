// Compact mesh coding shared by the build tool (encode) and the game (decode).
// Triangles walk across shared edges, positions use parallelogram prediction, normals are coded against the face normal.
const E = 15, VF = 14, NB = 1023;
const zz = v => v < 0 ? -v * 2 - 1 : v * 2, uz = v => v & 1 ? -((v + 1) >> 1) : v >> 1;
class Out { constructor() { this.a = []; } u8(v) { this.a.push(v & 255); } var(v) { while (v > 127) { this.a.push(v & 127 | 128); v = Math.floor(v / 128); } this.a.push(v); } }
class In { constructor(b) { this.b = b; this.p = 0; } u8() { return this.b[this.p++]; } var() { let r = 0, m = 1, c; do { c = this.b[this.p++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; } }
const octQ = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / s, v = y / s; if (z < 0) { const t = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1); v = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); u = t; } return [Math.round((u * 0.5 + 0.5) * NB), Math.round((v * 0.5 + 0.5) * NB)]; };
const faceN = (P, S, a, b, c) => { const ux = (P[b * 3] - P[a * 3]) * S[0], uy = (P[b * 3 + 1] - P[a * 3 + 1]) * S[1], uz_ = (P[b * 3 + 2] - P[a * 3 + 2]) * S[2], vx = (P[c * 3] - P[a * 3]) * S[0], vy = (P[c * 3 + 1] - P[a * 3 + 1]) * S[1], vz = (P[c * 3 + 2] - P[a * 3 + 2]) * S[2]; return octQ(uy * vz - uz_ * vy, uz_ * vx - ux * vz, ux * vy - uy * vx); };

// m: { pos (integers), nrm (snorm16 oct), ao, va, pal (bytes), idx }, S: size of one position step per axis
export function encodeMesh(m, S) {
  const s = { t: new Out(), x: new Out(), p0: new Out(), p1: new Out(), p2: new Out(), at: new Out(), n0: new Out(), n1: new Out(), ao: new Out(), va: new Out(), pal: new Out() };
  const n = m.ao.length, vp = new Int32Array(n), key = new Map(), Q = []; for (let v = 0; v < n; v++) { const k = m.pos[v * 3] + m.pos[v * 3 + 1] * 65536 + m.pos[v * 3 + 2] * 4294967296; let i = key.get(k); if (i === undefined) { i = Q.length / 3; key.set(k, i); Q.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]); } vp[v] = i; }
  const T = []; for (let i = 0; i < m.idx.length; i += 3) { const a = vp[m.idx[i]], b = vp[m.idx[i + 1]], c = vp[m.idx[i + 2]]; if (a !== b && b !== c && a !== c) T.push([m.idx[i], m.idx[i + 1], m.idx[i + 2]]); }
  const np = Q.length / 3, dir = new Map(), dk = (a, b) => a * np + b; T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const q = dk(vp[t[k]], vp[t[(k + 1) % 3]]), l = dir.get(q); if (l) l.push(i); else dir.set(q, [i]); } });
  const used = new Uint8Array(T.length), map = new Int32Array(np).fill(-1), P = []; let hi = 0, next = 0, ef = [], vf = []; const lists = [], last = []; const V = []; // V: decoded vertices
  const nq = v => [Math.round((m.nrm[v * 2] / 32767 * 0.5 + 0.5) * NB), Math.round((m.nrm[v * 2 + 1] / 32767 * 0.5 + 0.5) * NB)];
  const newPos = (pid, pr) => { map[pid] = hi++; for (let k = 0; k < 3; k++) { const v = Q[pid * 3 + k]; [s.p0, s.p1, s.p2][k].var(zz(v - pr[k])); P.push(v); } lists.push([]); last.push(0); };
  for (let done = 0; done < T.length; done++) {
    let ti = -1, slot = -1, rot = 0; for (let e = ef.length - 1; e >= 0 && ti < 0; e--) { const l = dir.get(dk(ef[e][3], ef[e][4])); if (l) for (const c of l) if (!used[c]) { ti = c; slot = ef.length - 1 - e; const t = T[c]; for (rot = 0; rot < 3; rot++) if (vp[t[rot]] === ef[e][3] && vp[t[(rot + 1) % 3]] === ef[e][4]) break; break; } }
    if (ti < 0) { while (used[next]) next++; ti = next; rot = 0; } used[ti] = 1; const t = T[ti], v = [t[rot], t[(rot + 1) % 3], t[(rot + 2) % 3]], q = v.map(x => vp[x]);
    const pv = []; const vert = (pid, pr) => { if (map[pid] < 0) { newPos(pid, pr); return 0; } const f = vf.indexOf(map[pid]); if (f >= 0) return 1 + (vf.length - 1 - f); s.x.var(hi - 1 - map[pid]); return 15; };
    if (slot >= 0) { const e = ef[ef.length - 1 - slot], A = e[0], B = e[1], C = e[2]; const c = vert(q[2], [0, 1, 2].map(k => P[A * 3 + k] + P[B * 3 + k] - P[C * 3 + k])); s.t.u8(slot << 4 | c); }
    else { const L = hi ? [P[hi * 3 - 3], P[hi * 3 - 2], P[hi * 3 - 1]] : [0, 0, 0]; s.t.u8(0xF0); for (let k = 0; k < 3; k++) { const pr = k ? [0, 1, 2].map(j => P[map[q[k - 1]] * 3 + j]) : L; s.t.u8(vert(q[k], pr)); } }
    const [a, b, c] = q.map(x => map[x]); if (slot < 0) ef.push([b, a, c, q[1], q[0]]); ef.push([c, b, a, q[2], q[1]], [a, c, b, q[0], q[2]]); while (ef.length > E) ef.shift(); for (const x of slot >= 0 ? [c] : [a, b, c]) { const i = vf.indexOf(x); if (i >= 0) vf.splice(i, 1); vf.push(x); if (vf.length > VF) vf.shift(); }
    let fn = null; const got = []; for (let k = 0; k < 3; k++) {
      const pid = [a, b, c][k], l = lists[pid], i = l.findIndex(x => x[0] === v[k]); if (i >= 0) { s.at.u8(i === last[pid] ? 0 : 2 + i); last[pid] = i; got.push(l[i][1]); continue; }
      if (l.length) s.at.u8(1); if (!fn) fn = faceN(P, S, a, b, c); const N = nq(v[k]), R = V.length, pa = got.length ? got.reduce((z, g) => z + V[g][0], 0) / got.length | 0 : 40, pb = got.length ? got.reduce((z, g) => z + V[g][1], 0) / got.length | 0 : 24, pc = got.length ? V[got[got.length - 1]][2] : R ? V[R - 1][2] : 0;
      s.n0.var(zz(N[0] - fn[0])); s.n1.var(zz(N[1] - fn[1])); const A6 = m.ao[v[k]] >> 2, V6 = m.va[v[k]] >> 2; s.ao.u8(zz(A6 - pa)); s.va.u8(zz(V6 - pb)); s.pal.u8(m.pal[v[k]] ^ pc); V.push([A6, V6, m.pal[v[k]]]); last[pid] = l.length; l.push([v[k], R]); got.push(R);
    }
  }
  return { streams: Object.values(s).map(o => Uint8Array.from(o.a)), tris: T.length, verts: V.length };
}

export function decodeMesh(streams, tris, verts, S) {
  const [t, x, p0, p1, p2, at, n0, n1, sa, sv, sp] = streams.map(b => new In(b)), P = [], ps = [p0, p1, p2];
  const pos = new Uint16Array(verts * 3), nrm = new Int16Array(verts * 2), ao = new Uint8Array(verts), va = new Uint8Array(verts), pal = new Uint8Array(verts), idx = new Uint32Array(tris * 3); let hi = 0, nv = 0; const lists = [], last = [], ef = [], vf = [];
  const mk = (a, b, c) => { P.push(uz(ps[0].var()) + a, uz(ps[1].var()) + b, uz(ps[2].var()) + c); lists.push(null); last.push(0); return hi++; }, ref = c => c === 15 ? hi - 1 - x.var() : vf[vf.length - c];
  for (let i = 0; i < tris; i++) {
    const h = t.u8(), slot = h >> 4; let a, b, c;
    if (slot < 15) { const e = ef[ef.length - 1 - slot], C = e[2]; a = e[0]; b = e[1]; const k = h & 15; c = k ? ref(k) : mk(P[a * 3] + P[b * 3] - P[C * 3], P[a * 3 + 1] + P[b * 3 + 1] - P[C * 3 + 1], P[a * 3 + 2] + P[b * 3 + 2] - P[C * 3 + 2]); }
    else { const L = hi ? hi * 3 - 3 : -1; let k = t.u8(); a = k ? ref(k) : L < 0 ? mk(0, 0, 0) : mk(P[L], P[L + 1], P[L + 2]); k = t.u8(); b = k ? ref(k) : mk(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); k = t.u8(); c = k ? ref(k) : mk(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]); ef.push([b, a, c]); }
    ef.push([c, b, a], [a, c, b]); while (ef.length > E) ef.shift(); if (slot === 15) { for (const q of [a, b]) { const j = vf.indexOf(q); if (j >= 0) vf.splice(j, 1); vf.push(q); if (vf.length > VF) vf.shift(); } } { const j = vf.indexOf(c); if (j >= 0) vf.splice(j, 1); vf.push(c); if (vf.length > VF) vf.shift(); }
    let fn = null, g0 = -1, g1 = -1; for (let k = 0; k < 3; k++) {
      const pid = k === 0 ? a : k === 1 ? b : c; let l = lists[pid], v = -1; if (l) { const q = at.u8(); if (q !== 1) { const j = q ? q - 2 : last[pid]; last[pid] = j; v = l[j]; } } else l = lists[pid] = [];
      if (v < 0) {
        if (!fn) fn = faceN(P, S, a, b, c); v = nv++; pos[v * 3] = P[pid * 3]; pos[v * 3 + 1] = P[pid * 3 + 1]; pos[v * 3 + 2] = P[pid * 3 + 2]; nrm[v * 2] = Math.round(((uz(n0.var()) + fn[0]) / NB * 2 - 1) * 32767); nrm[v * 2 + 1] = Math.round(((uz(n1.var()) + fn[1]) / NB * 2 - 1) * 32767);
        const pa = g1 >= 0 ? (ao[g0] + ao[g1]) / 2 | 0 : g0 >= 0 ? ao[g0] : 40, pb = g1 >= 0 ? (va[g0] + va[g1]) / 2 | 0 : g0 >= 0 ? va[g0] : 24, pc = g1 >= 0 ? pal[g1] : g0 >= 0 ? pal[g0] : v ? pal[v - 1] : 0; ao[v] = uz(sa.u8()) + pa; va[v] = uz(sv.u8()) + pb; pal[v] = sp.u8() ^ pc; last[pid] = l.length; l.push(v);
      }
      if (g0 < 0) g0 = v; else if (g1 < 0) g1 = v; idx[i * 3 + k] = v;
    }
  }
  for (let v = 0; v < verts; v++) { ao[v] = ao[v] * 255 / 63; va[v] = va[v] * 255 / 63; }
  return { pos, nrm, ao, va, pal, idx };
}
