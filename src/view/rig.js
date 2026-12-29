// Skeletons, inverse kinematics and skin weights. Shared by the game and by the offline sculptor (bind poses).
// Fighters face +x, left is +y, up is +z. Limb bones run along their own -z axis.
import { trs, mulT, sin, cos, sqrt, clamp, lerp, exp, hypot, min, max, smooth } from '../core/math.js';
export const BN = 16; // hips chest head | L upper arm, forearm, hand | R same | L thigh, shin, foot | R same | tail
const base = { hip: 1.55, sp: 1.74, nk: 2.66, nx: 0, sh: 2.46, sw: .47, sx: 0, ua: .58, fa: .54, A: .80, hw: .21, th: .71, sn: .69, an: .16, L: .13, r: [.30, .34, .30, .15, .13, .15, .15, .13, .15, .20, .16, .14, .20, .16, .14, .1] };
const S = (o = {}) => Object.assign({}, base, o);
const CK = (b, z, l) => ({ p: 1, j: [-b, 0, z], d: [-.12, 0, -1], l });
export const RIGS = { // tail: the cloak, hung from the chest
  maren: S({ hip: 1.60, sp: 1.80, sh: 2.52, nk: 2.72, sw: .49, th: .74, sn: .71, tail: CK(.33, 2.60, 1.9) }), cairn: S({ hip: 1.62, sp: 1.88, sh: 2.86, nk: 3.02, nx: .08, sw: .78, ua: .72, fa: .68, hw: .32, th: .73, sn: .70, an: .19, A: .62, hand: 1.42, tail: CK(.42, 2.9, 1.7) }), ysra: S({ hip: 1.66, sp: 1.84, sh: 2.50, nk: 2.70, sw: .40, ua: .56, fa: .53, hw: .185, th: .77, sn: .74, an: .15, hand: .92, tail: CK(.28, 2.52, 1.5) }),
  bones: S({ hip: 1.48, sp: 1.66, sh: 2.42, nk: 2.58, sw: .45, ua: .57, fa: .53, hw: .19, th: .68, sn: .66, tail: CK(.24, 2.4, 1.0) }), pike: S({ hip: 1.78, sp: 1.98, sh: 2.86, nk: 3.00, sw: .46, ua: .66, fa: .62, th: .83, sn: .80, tail: CK(.26, 2.9, 1.9) }), ghoul: S({ hip: .88, sp: 1.02, sh: 1.56, nk: 1.68, nx: .10, sw: .44, ua: .50, fa: .48, hw: .24, th: .39, sn: .36, an: .13, hand: 1.15 }), ogre: S({ hip: 1.52, sp: 1.80, sh: 2.98, nk: 3.10, nx: .16, sw: .92, ua: .80, fa: .78, hw: .40, th: .68, sn: .65, an: .19, A: .62, hand: 1.55 }), reaver: S({ hip: 1.68, sp: 1.86, sh: 2.60, nk: 2.86, sw: .41, th: .78, sn: .75, tail: CK(.34, 2.3, 1.2) }), knight: S({ hip: 1.50, sp: 1.70, sh: 2.52, nk: 2.66, sw: .58, ua: .58, fa: .54, hw: .25, th: .69, sn: .66, tail: CK(.36, 2.56, 1.8) }), pyre: S({ hip: 1.36, sp: 1.56, sh: 2.40, nk: 2.62, sw: .54, ua: .60, fa: .56, hw: .24, th: .62, sn: .59, hand: 1.1, tail: CK(.36, 2.4, 1.7) }),
  warlord: S({ hip: 1.56, sp: 1.88, sh: 3.08, nk: 3.20, nx: .20, sw: 1.04, ua: .86, fa: .82, hw: .44, th: .69, sn: .67, an: .2, A: .62, hand: 1.65, tail: CK(.62, 3.2, 2.0) }), witch: S({ hip: 1.96, sp: 2.14, sh: 2.96, nk: 3.16, sw: .44, ua: .72, fa: .68, th: .91, sn: .88, hw: .21, an: .17, tail: CK(.34, 3.0, 2.6) }), rotwood: S({ hip: 1.75, sp: 2.05, sh: 3.30, nk: 3.30, nx: .55, sw: .95, ua: 1.10, fa: 1.05, hw: .42, th: .80, sn: .76, an: .2, A: .55, hand: 1.7 }), forgelord: S({ hip: 1.50, sp: 1.82, sh: 3.42, nk: 3.82, sw: 1.20, ua: .92, fa: .88, hw: .50, th: .67, sn: .64, an: .2, A: .58, hand: 1.75 }), pale: S({ hip: 1.98, sp: 2.18, sh: 3.00, nk: 3.24, sw: .50, ua: .74, fa: .70, th: .92, sn: .89, tail: CK(.32, 3.06, 2.5) }), king: S({ hip: 2.04, sp: 2.36, sh: 3.46, nk: 3.66, sw: .80, ua: .94, fa: .90, hw: .34, th: .95, sn: .92, an: .19, hand: 1.45, A: .62, tail: CK(.54, 3.5, 3.0) }),
};
const inv = m => { const [a, b, c, x, d, e, f, y, g, h, i, z] = m; return [a, d, g, -(a * x + d * y + g * z), b, e, h, -(b * x + e * y + h * z), c, f, i, -(c * x + f * y + i * z)]; };
const nrm = v => { const l = hypot(v[0], v[1], v[2]) || 1e-9; return [v[0] / l, v[1] / l, v[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sb = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], ad = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export { nrm, dot, crs };
const T = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
// joints and frames of the pose the model was sculpted in
export function bind(g) {
  if (g.B) return g.B; const B = [T(0, 0, g.hip), T(0, 0, g.sp), T(g.nx, 0, g.nk)]; const limb = (x, y, z, a, l1, l2) => { const d = [0, sin(a), -cos(a)], q = (p) => trs(p[0], p[1], p[2], 0, 0, a), j = [x, y, z], k = ad(j, d, l1), w = ad(k, d, l2); return [q(j), q(k), q(w)]; };
  B.push(...limb(g.sx, g.sw, g.sh, g.A, g.ua, g.fa), ...limb(g.sx, -g.sw, g.sh, -g.A, g.ua, g.fa)); for (const s of [1, -1]) { const L = limb(0, s * g.hw, g.hip - .04, s * g.L, g.th, g.sn); L[2] = T(L[2][3], L[2][7], L[2][11]); B.push(...L); }
  B.push(g.tail ? T(...g.tail.j) : T(0, 0, g.hip)); g.B = B; g.BI = B.map(inv); return B;
}
const PARENT = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13, 1];
// up to three bones per vertex: the nearest one, blended across the joint plane with its neighbours
export function weights(g, pos, n, bb0, bbs, tailFn) {
  const B = bind(g), J = B.map(m => [m[3], m[7], m[11]]), D = B.map((m, i) => i < 3 ? [0, 0, 1] : i === 11 || i === 14 ? [1, 0, 0] : i === 15 ? (g.tail ? nrm(g.tail.d) : [0, 0, -1]) : [-m[2], -m[6], -m[10]]), hl = g.hand || 1, len = [g.sp - g.hip, g.nk - g.sp, .55, g.ua, g.fa, .3 * hl, g.ua, g.fa, .3 * hl, g.th, g.sn, .3, g.th, g.sn, .3, g.tail ? g.tail.l : .1], R = [g.hw + .12, g.sw * .85, .32, .16 * hl, .14 * hl, .18 * hl, .16 * hl, .14 * hl, .18 * hl, .22, .17, .15, .22, .17, .15, .10], out = new Uint8Array(n * 8);
  const kids = PARENT.map((_, i) => PARENT.map((p, j) => p === i && (j < 15 || g.tail) ? j : -1).filter(j => j >= 0));
  for (let v = 0; v < n; v++) {
    const p = [0, 1, 2].map(k => bb0[k] + pos[v * 3 + k] / 65535 * bbs[k]); let b = 0, bd = 1e9; const seg = i => { const q = sb(p, J[i]), t = clamp(dot(q, D[i]), 0, len[i]); return hypot(...sb(q, [D[i][0] * t, D[i][1] * t, D[i][2] * t])) / R[i]; };
    for (let i = 0; i < 15; i++) { const d = seg(i); if (d < bd) { bd = d; b = i; } } const W = new Map([[b, 1]]);
    const blend = (par, kid, r) => { let nn = nrm(ad(par < 3 && kid > 2 ? D[kid] : D[par], D[kid])); if (kid === 11 || kid === 14) nn = [.2, 0, -.98]; const s = dot(sb(p, J[kid]), nn), w = smooth(-r, r, s); return w; };
    const jr = k => k === 1 ? .30 : k === 2 ? .12 : k === 3 || k === 6 ? .17 * hl : k === 9 || k === 12 ? .20 : k === 4 || k === 7 ? .13 * hl : k === 10 || k === 13 ? .15 : .07 * hl;
    if (PARENT[b] >= 0) { const w = blend(PARENT[b], b, jr(b)); if (w < 1) { W.set(b, w); W.set(PARENT[b], 1 - w); } }
    for (const k of kids[b]) { if (k === 15) continue; if (seg(k) > 2.2) continue; const w = blend(b, k, jr(k)); if (w > 0) { W.set(b, W.get(b) * (1 - w)); W.set(k, (W.get(k) || 0) + w); } }
    if (b === 9 || b === 12) { const y = Math.abs(p[1]), k = smooth(g.hw * .75, 0, y) * .8; if (k > 0) { const a = W.get(b); W.set(b, a * (1 - k)); W.set(0, (W.get(0) || 0) + a * k); } } // coats and seats follow the hips
    if (tailFn) { const k = tailFn(p, g); if (k > 0) { for (const [q, w] of W) W.set(q, w * (1 - k)); W.set(15, (W.get(15) || 0) + k); } }
    const L = [...W].filter(e => e[1] > .004).sort((a, c) => c[1] - a[1]).slice(0, 3); let s = 0; for (const e of L) s += e[1]; L.forEach((e, i) => { out[v * 8 + i] = e[0]; out[v * 8 + 4 + i] = Math.round(e[1] / s * 255); });
  }
  return out;
}
// ---------------------------------------------------------------- poses
// h hips offset, b hips yaw/pitch/roll, c chest, n head, l and r hands (arm lengths from the shoulder), f and g feet (leg lengths),
// p foot pitch, k 0 feet on the ground frame, 1 feet hang from the hips, e elbows raised, w wrist turn
const KEYS = ['h', 'b', 'c', 'n', 'l', 'r', 'f', 'g', 'p', 'k', 'e', 'w'], SIZE = [3, 3, 3, 3, 3, 3, 3, 3, 2, 1, 2, 2], PN = 31; const OFF = {}; { let o = 0; KEYS.forEach((k, i) => { OFF[k] = o; o += SIZE[i]; }); }
export { KEYS, SIZE, PN };
export const flat = (o, from) => { const a = from ? Float64Array.from(from) : new Float64Array(PN); for (const k in o) { if (OFF[k] === undefined) throw new Error('pose key ' + k); const v = o[k], i = OFF[k]; if (typeof v === 'number') a[i] = v; else for (let j = 0; j < v.length; j++) a[i + j] = v[j]; } return a; };
export const mirror = a => { const o = Float64Array.from(a), sw = (i, j, n) => { for (let k = 0; k < n; k++) { o[i + k] = a[j + k]; o[j + k] = a[i + k]; } }; o[1] = -a[1]; for (const i of [3, 6, 9]) { o[i] = -a[i]; o[i + 2] = -a[i + 2]; } sw(12, 15, 3); sw(18, 21, 3); for (const i of [13, 16, 19, 22]) o[i] = -o[i]; sw(24, 25, 1); sw(27, 28, 1); sw(29, 30, 1); return o; };
const frame = (o, d, y) => { const z = [-d[0], -d[1], -d[2]], x = nrm(crs(y, z)), Y = crs(z, x); return [x[0], Y[0], z[0], o[0], x[1], Y[1], z[1], o[1], x[2], Y[2], z[2], o[2]]; };
function ik(s, w, l1, l2, pole, leg) { let a = sb(w, s), d = hypot(...a); const m = (l1 + l2) * .998; a = a.map(v => v / (d || 1e-6)); d = clamp(d, abs1(l1 - l2) + .02, m); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = sqrt(max(0, l1 * l1 - x * x)); let e = ad(pole, a, -dot(pole, a)); if (hypot(...e) < 1e-3) e = [0, 0, 1]; e = nrm(e); const k = ad(ad(s, a, x), e, h), W = ad(s, a, d), y = nrm(leg ? crs(e, a) : crs(a, e)); return [frame(s, nrm(sb(k, s)), y), frame(k, nrm(sb(W, k)), y), W]; }
const abs1 = Math.abs, xp = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]], xd = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[4] * p[0] + m[5] * p[1] + m[6] * p[2], m[8] * p[0] + m[9] * p[1] + m[10] * p[2]];
export { xp, xd };
// M: world transform of the feet (may be scaled). Returns the 16 world frames
export function solve(g, a, M, out = []) {
  bind(g); const LL = g.th + g.sn, H = out[0] = mulT(M, trs(a[0] * LL, a[1] * LL, g.hip + a[2] * LL, a[3], a[4], a[5])), C = out[1] = mulT(H, trs(0, 0, g.sp - g.hip, a[6], a[7], a[8])); out[2] = mulT(C, trs(g.nx, 0, g.nk - g.sp, a[9], a[10], a[11])); const AL = g.ua + g.fa;
  for (const [s, i, b] of [[1, 12, 3], [-1, 15, 6]]) { const S0 = [g.sx, s * g.sw, g.sh - g.sp], w = ad(S0, [a[i], a[i + 1], a[i + 2]], AL), ev = a[s > 0 ? 27 : 28], q = ik(S0, w, g.ua, g.fa, [-.45, s * (.45 + ev * .8), -.8 + ev * 1.3], false); out[b] = mulT(C, q[0]); out[b + 1] = mulT(C, q[1]); out[b + 2] = mulT(out[b + 1], trs(0, 0, -g.fa, a[s > 0 ? 29 : 30])); }
  const kf = a[26], HI = kf < 1 ? mulT(trs(a[0] * LL, a[1] * LL, g.hip + a[2] * LL, a[3], a[4], a[5]), T(0, 0, 0)) : null;
  for (const [s, i, b, pi] of [[1, 18, 9, 24], [-1, 21, 12, 25]]) { // work in the body frame
    const HB = HI || trs(a[0] * LL, a[1] * LL, g.hip + a[2] * LL, a[3], a[4], a[5]), J = xp(HB, [0, s * g.hw, -.04]), g0 = [a[i] * LL, s * g.hw + a[i + 1] * LL, g.an + a[i + 2] * LL], g1 = xp(HB, [a[i] * LL, s * g.hw + a[i + 1] * LL, -.04 - LL * (1 - a[i + 2])]), w = [0, 1, 2].map(k => lerp(g0[k], g1[k], kf)), fw = nrm(ad([1, s * .18, .15], xd(HB, [1, s * .12, 0]), .6 + kf * 3)), q = ik(J, w, g.th, g.sn, fw, true); out[b] = mulT(M, q[0]); out[b + 1] = mulT(M, q[1]); const P = a[pi], yaw = s * .22, F0 = trs(q[2][0], q[2][1], q[2][2], yaw + a[3] * .35, P, 0); if (kf > .01) { const S1 = mulT(q[1], trs(0, 0, -g.sn, s * .1, P, 0)); if (kf > .99) out[b + 2] = mulT(M, S1); else out[b + 2] = mulT(M, nlerp(F0, S1, kf)); } else out[b + 2] = mulT(M, F0);
  }
  if (!g.tail) out[15] = out[0]; return out;
}
const nlerp = (A, B, t) => { const m = A.map((v, i) => lerp(v, B[i], t)); const x = nrm([m[0], m[4], m[8]]); let y = [m[1], m[5], m[9]]; y = nrm(ad(y, x, -dot(x, y))); const z = crs(x, y); return [x[0], y[0], z[0], m[3], x[1], y[1], z[1], m[7], x[2], y[2], z[2], m[11]]; };
// loose end (scarf, coat tails): a damped pendulum in world space. st keeps { p, v }
export function tail(g, F, st, dt, grav = 1) {
  const t = g.tail; if (!t) return; const P = F[t.p], B = g.B[t.p], o = [t.j[0] - B[3], t.j[1] - B[7], t.j[2] - B[11]], j = xp(P, o), s = hypot(P[0], P[4], P[8]), rest = nrm(xd(P, nrm(t.d))), L = t.l * s; if (t.stiff) { st.a = (st.a || 0) + dt * 5; F[15] = mulT(P, trs(o[0], o[1], o[2], 0, 0, st.a)); return; } if (!st.p || hypot(...sb(st.p, j)) > L * 3) { st.p = ad(j, rest, L); st.v = [0, 0, 0]; }
  const n = max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { const want = ad(j, rest, L); for (let k = 0; k < 3; k++) { st.v[k] += ((want[k] - st.p[k]) * 90 - st.v[k] * 6 - (k === 2 ? 14 * grav : 0) + (st.w ? st.w[k] : 0)) * h; st.p[k] += st.v[k] * h; } const d = nrm(sb(st.p, j)); st.p = ad(j, d, L); }
  const d = nrm(sb(st.p, j)), d0 = nrm(t.d); // shortest rotation from the rest direction, expressed in world axes, on top of the parent
  const c = dot(rest, d), ax = crs(rest, d), k = 1 / (1 + max(c, -.95)), R = [c + ax[0] * ax[0] * k, ax[0] * ax[1] * k - ax[2], ax[0] * ax[2] * k + ax[1], 0, ax[1] * ax[0] * k + ax[2], c + ax[1] * ax[1] * k, ax[1] * ax[2] * k - ax[0], 0, ax[2] * ax[0] * k - ax[1], ax[2] * ax[1] * k + ax[0], c + ax[2] * ax[2] * k, 0], Q = P.slice(); Q[3] = Q[7] = Q[11] = 0; const m = mulT(R, Q); m[3] = j[0]; m[7] = j[1]; m[11] = j[2]; F[15] = m; void d0;
}
// move the left hand onto a point of the world (the far end of a two-handed weapon). k: how firmly
export function regrip(g, F, P, k) { const C = F[1], z = C[0] * C[0] + C[4] * C[4] + C[8] * C[8], d = [P[0] - C[3], P[1] - C[7], P[2] - C[11]], q = [0, 1, 2].map(i => (C[i] * d[0] + C[i + 4] * d[1] + C[i + 8] * d[2]) / z), S0 = [g.sx, g.sw, g.sh - g.sp], AL = g.ua + g.fa; if (hypot(...sb(q, S0)) > AL * 1.5) return; const H = F[5], h = [H[3] - C[3], H[7] - C[7], H[11] - C[11]], w0 = [0, 1, 2].map(i => (C[i] * h[0] + C[i + 4] * h[1] + C[i + 8] * h[2]) / z), w = w0.map((v, i) => lerp(v, q[i], k)), r = ik(S0, w, g.ua, g.fa, [-.45, .75, -.5], false); F[3] = mulT(C, r[0]); F[4] = mulT(C, r[1]); F[5] = mulT(F[4], T(0, 0, -g.fa)); }
// 16 skin matrices, 12 floats each
export function skin(g, F, out, o) { for (let i = 0; i < BN; i++) { const m = mulT(F[i], g.BI[i]); for (let k = 0; k < 12; k++) out[o + i * 12 + k] = m[k]; } }
void exp; void min;
