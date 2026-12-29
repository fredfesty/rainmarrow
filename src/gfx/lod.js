// Simpler copies of the models for when they are small on the screen: points that share a cell of a grid become one point.
const { max, min, sqrt, floor, round, abs } = Math;
const oct = (n, o, i) => { let x = n[i] / 32767, y = n[i + 1] / 32767; const z = 1 - abs(x) - abs(y), t = max(-z, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; o[0] = x; o[1] = y; o[2] = z; };
export function edgeOf(m) { // typical length of a triangle's side
  const S = [0, 1, 2].map(k => (m.bb[k + 3] - m.bb[k]) / 65535), P = m.pos, step = max(1, floor(m.m / 3 / 400)) * 3; let s = 0, n = 0;
  for (let i = 0; i < m.m; i += step) { const a = m.idx[i] * 3, b = m.idx[i + 1] * 3; s += Math.hypot((P[a] - P[b]) * S[0], (P[a + 1] - P[b + 1]) * S[1], (P[a + 2] - P[b + 2]) * S[2]); n++; } return s / max(1, n);
}
function cluster(m, cell) {
  const S = [0, 1, 2].map(k => (m.bb[k + 3] - m.bb[k]) / 65535 / cell), cells = new Map(), groups = new Map(), toG = new Uint32Array(m.n), cp = [], gs = [], v = [0, 0, 0];
  // where the two sides of something thin (a post, a rope, a flag) would fall into one cell, the grid is three times finer
  const big = i => (floor(m.pos[i * 3] * S[0]) * 4096 + floor(m.pos[i * 3 + 1] * S[1])) * 4096 + floor(m.pos[i * 3 + 2] * S[2]), sum = new Map(); for (let i = 0; i < m.n; i++) { const k = big(i); let q = sum.get(k); if (!q) sum.set(k, q = [0, 0, 0, 0]); oct(m.nrm, v, i * 2); const l = Math.hypot(...v) || 1; q[0] += v[0] / l; q[1] += v[1] / l; q[2] += v[2] / l; q[3]++; }
  for (let i = 0; i < m.n; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], q0 = sum.get(big(i)), w = q0[3] > 3 && Math.hypot(q0[0], q0[1], q0[2]) < q0[3] * .35 ? 3 : 1, k = ((floor(x * S[0] * w) * 4096 + floor(y * S[1] * w)) * 4096 + floor(z * S[2] * w)) * 2 + (w > 1 ? 1 : 0); let c = cells.get(k); if (c === undefined) { c = cp.length / 4; cells.set(k, c); cp.push(0, 0, 0, 0); } cp[c * 4] += x; cp[c * 4 + 1] += y; cp[c * 4 + 2] += z; cp[c * 4 + 3]++;
    oct(m.nrm, v, i * 2); const side = abs(v[0]) > abs(v[1]) && abs(v[0]) > abs(v[2]) ? (v[0] > 0 ? 0 : 1) : abs(v[1]) > abs(v[2]) ? (v[1] > 0 ? 2 : 3) : v[2] > 0 ? 4 : 5, gk = (c * 6 + side) * 256 + m.par[i * 4 + 3]; let g = groups.get(gk);
    if (g === undefined) { g = gs.length; groups.set(gk, g); gs.push({ c, n: 0, v: [0, 0, 0], q: [0, 0, 0, 0, 0, 0, 0], l: m.par[i * 4 + 3] }); } const G = gs[g]; G.n++; for (let j = 0; j < 3; j++) G.v[j] += v[j]; for (let j = 0; j < 4; j++) G.q[j] += m.col[i * 4 + j]; for (let j = 0; j < 3; j++) G.q[4 + j] += m.par[i * 4 + j]; toG[i] = g;
  }
  const idx = [], seen = new Set(), N = cp.length / 4; for (let i = 0; i < m.m; i += 3) { const a = toG[m.idx[i]], b = toG[m.idx[i + 1]], c = toG[m.idx[i + 2]], p = gs[a].c, q = gs[b].c, r = gs[c].c; if (p === q || q === r || p === r) continue; const lo = min(p, q, r), h = lo === p ? [p, q, r] : lo === q ? [q, r, p] : [r, p, q], key = (h[0] * N + h[1]) * N + h[2]; if (seen.has(key)) continue; seen.add(key); idx.push(a, b, c); }
  const n = gs.length, o = { name: m.name, n, m: idx.length, bb: m.bb, tex: m.tex, pos: new Uint16Array(n * 3), nrm: new Int16Array(n * 2), col: new Uint8Array(n * 4), par: new Uint8Array(n * 4), idx: Uint32Array.from(idx) };
  gs.forEach((G, i) => { for (let j = 0; j < 3; j++) o.pos[i * 3 + j] = round(cp[G.c * 4 + j] / cp[G.c * 4 + 3]); let [x, y, z] = G.v; const s = abs(x) + abs(y) + abs(z) || 1; x /= s; y /= s; if (z < 0) { const t = (1 - abs(y)) * (x >= 0 ? 1 : -1); y = (1 - abs(x)) * (y >= 0 ? 1 : -1); x = t; } o.nrm[i * 2] = round(x * 32767); o.nrm[i * 2 + 1] = round(y * 32767); for (let j = 0; j < 4; j++) o.col[i * 4 + j] = round(G.q[j] / G.n); for (let j = 0; j < 3; j++) o.par[i * 4 + j] = round(G.q[4 + j] / G.n); o.par[i * 4 + 3] = G.l; }); return o;
}
// up to three simpler copies, each with about a third of the triangles of the one before
export function simpler(m) { const out = []; m.e = edgeOf(m); let c = m.e * 1.5, last = m; while (out.length < 3 && last.m > 900) { let q = cluster(m, c), t = 0; while (q.m > last.m * .45 && t++ < 6) { c *= 1.25; q = cluster(m, c); } if (q.m < 60 || q.m > last.m * .8) break; q.e = max(edgeOf(q), last.e * 1.2); out.push(q); last = q; c *= 1.6; } return out; }
