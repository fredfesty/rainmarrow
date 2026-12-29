// Deferred HDR renderer: shadows, occlusion, volumetric light, hundreds of point lights, temporal anti-aliasing, bloom.
import { gl, canvas, caps, Program, programs, tex, freeTex, fbo, freeFbo, target, tri, blend } from './gl.js';
import * as G from './shaders_gen.js';
import * as S from './shaders.js';
import * as W from './ground.js';
import { simpler } from './lod.js';
import { m4, perspective, ortho, lookAt, mul4, inv4, hypot, min, max, floor, clamp, PI } from '../core/math.js';

const IN = 28, FXN = 16, ZERO = new Array(12).fill(0);
export const FX = { GLOW: 0, SPARK: 1, FIRE: 2, SMOKE: 3, RING: 4, FLASH: 5, ORB: 6, NEEDLE: 7, BOLT: 8, WAVE: 9, HELIX: 10, RICO: 11, FLAME: 12, EXHAUST: 13, PLASMA: 14, CHARGE: 15, ARC: 16, SHIELD: 17, MOTE: 18, BEAM: 19, AIM: 20, HALO: 21, EMBER: 22, RETICLE: 23, BUBBLE: 24 };
export const QUALITY = {
  ultra: { scale: 1, fog: 28, shadow: 3072, ao: 1, det: 1024, fire: 2048 },
  high: { scale: 0.9, fog: 18, shadow: 2048, ao: 1, det: 1024, fire: 2048 },
  medium: { scale: 0.72, fog: 12, shadow: 1536, ao: 1, det: 512, fire: 1024, sky: 1024 },
  low: { scale: 0.55, fog: 8, shadow: 1024, ao: 0, det: 512, fire: 1024, sky: 1024 },
  // for old and small graphics cards: few pixels (px: at most this many), short loops, simpler models (lod: how long, in 720ths of the picture's height, a triangle's side may get)
  lite: { scale: 0.8, fog: 7, shadow: 1024, ao: 0, det: 512, fire: 512, sky: 512, px: 580000, lod: 12, lite: 1 },
};

// clip planes of a view, as unit normals, and a ball test against them
const planes = M => { const P = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const a = M[3] + s * M[i], b = M[7] + s * M[4 + i], c = M[11] + s * M[8 + i], l = hypot(a, b, c) || 1; P.push(a / l, b / l, c / l, (M[15] + s * M[12 + i]) / l); } return P; };
const inside = (P, x, y, z, r) => { for (let i = 0; i < 24; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < -r) return false; return true; };
export class Renderer {
  constructor({ quality = 'ultra' } = {}) {
    this.canvas = canvas; this.q = Object.assign({}, QUALITY[quality]); this.quality = quality; this.meshes = {}; this.lists = new Map(); this.frame = 0; this.stats = { gpu: 0 };
    this.fxA = [new Float32Array(FXN * 4096), new Float32Array(FXN * 2048), new Float32Array(FXN * 4096)]; this.fxN = [0, 0, 0]; this.lA = new Float32Array(8 * 256); this.lN = 0; this.dA = new Float32Array(8 * 64); this.dN = 0;
    this.V = m4(); this.P = m4(); this.PJ = m4(); this.VP = m4(); this.VPn = m4(); this.PVP = m4(); this.IVP = m4(); this.IVPn = m4(); this.SV = m4(); this.SP = m4(); this.SVP = m4(); this.reset = true; this.dyn = 1;
    const P = this.p = {};
    P.detH = new Program('detailH', G.DETAIL_H); P.detN = new Program('detailN', G.DETAIL_N); P.env = new Program('env', G.ENV); P.fire = new Program('fire', G.FIRE); P.noise = new Program('noise', G.NOISETEX);
    P.shadow = new Program('shadow', S.SHADOW_FS, S.SHADOW_VS); P.ssk = new Program('shadowskin', S.SHADOW_FS, S.SHADOW_VS, '#define SKIN\n'); P.ao = new Program('ao', S.AO_FS); P.aob = new Program('aoblur', S.AOBLUR_FS); P.fogup = new Program('fogup', S.FOGUP_FS);
    P.fx = new Program('fx', S.FX_FS, S.FX_VS); P.dist = new Program('distort', S.DIST_FS, S.DIST_VS); P.down = new Program('down', S.DOWN_FS); P.up = new Program('up', S.UP_FS); P.final = new Program('final', S.FINAL_FS); P.copy = new Program('copy', S.COPY_FS); P.cau = new Program('caustic', S.CAUSTIC_FS); P.gsh = new Program('gshadow', W.GSHADOW_FS, W.GSHADOW_VS);
  }
  // The programs that are different in the light mode. A plain texture() needs the neighbouring pixels, so Windows browsers then run both sides of every if: B avoids that.
  variant(lite, steps) { const V = this.vars = this.vars || {}, D = lite ? '#define LITE\n' : '', B = lite ? D + '#define texture(a,b) textureLod(a,b,0.)\n' : ''; return V[lite] || (V[lite] = { taa: new Program('taa', S.TAA_FS, undefined, D), gbuf: new Program('gbuffer', S.GBUF_FS, S.GBUF_VS, D), light: new Program('light', S.LIGHT_FS, undefined, B), pl: new Program('points', S.PL_FS, S.PL_VS, B), fog: new Program('fog', S.FOG_FS, undefined, B + `#define STEPS ${steps}\n`), gsk: new Program('gbufskin', S.GBUF_FS, S.GBUF_VS, D + '#define SKIN\n'), grd: new Program('ground', W.GROUND_FS, W.GROUND_VS, D) }); }
  // Changes the quality. Going to or from the light mode waits until the driver has its programs ready, so that the game does not stand still.
  setQuality(name) { const n = QUALITY[name], l = n.lite || 0; this.quality = name; this.want = { n, v: this.variant(l, n.fog) }; if (l === (this.q.lite || 0)) this.swap(); }
  swap() { const w = this.want; if (!Object.values(w.v).every(p => p.ready || p.done())) return false; for (const k in w.v) w.v[k].finish(); Object.assign(this.p, w.v); this.want = null; const { scale, ao, lite, px, lod } = w.n; Object.assign(this.q, { scale, ao, lite, px, lod }); if (this.shN !== w.n.shadow) this.setShadow(w.n.shadow); this.dyn = 1; this.W = 0; return true; }
  // how fast is this card? Milliseconds for a small, fixed piece of work
  bench() { const t = tex(192, 192, 'rgba8'), f = fbo([t]), b = new Uint8Array(4), go = () => { const a = performance.now(); target(f); this.p.fire.use({ uSeed: 1 }); tri(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return performance.now() - a; }; blend(null); gl.disable(gl.DEPTH_TEST); go(); const ms = min(go(), go(), go()); freeFbo(f); freeTex(t); return ms; }
  // pick(ms) may choose the quality from the measured speed
  async init(assets, tick = () => { }, pick = null) {
    if (pick) { const P = this.p.fire; let n = 0; while (!P.done() && n++ < 2000) await tick(.02, true); P.finish(); this.speed = this.bench(); this.quality = pick(this.speed); this.q = Object.assign({}, QUALITY[this.quality]); }
    Object.assign(this.p, this.variant(this.q.lite || 0, this.q.fog)); this.loadMeshes(assets); await tick(0.15);
    for (let i = 0; i < programs.length; i++) { let n = 0; while (!programs[i].done() && n++ < 2000) await tick(0.15 + 0.45 * i / programs.length, true); programs[i].finish(); }
    await tick(0.6); gl.disable(gl.DITHER); await this.makeTextures(tick); await tick(0.9); this.makeBuffers(); this.setShadow(this.q.shadow);
  }
  // light mode: copies what the camera sees, then what only casts a shadow into the picture; the rest is not drawn
  cull(m, o) {
    const D = this.iD, s = m.data, b = m.b0, e = m.b1, cx = b[0] + e[0] / 2, cy = b[1] + e[1] / 2, cz = b[2] + e[2] / 2, R = hypot(e[0], e[1], e[2]) / 2, late = this.late || (this.late = []); let nl = 0; m.nv = 0;
    for (let i = 0, a = 0; i < m.n; i++, a += IN) { const x = s[a] * cx + s[a + 1] * cy + s[a + 2] * cz + s[a + 3], y = s[a + 4] * cx + s[a + 5] * cy + s[a + 6] * cz + s[a + 7], z = s[a + 8] * cx + s[a + 9] * cy + s[a + 10] * cz + s[a + 11], r = R * max(hypot(s[a], s[a + 4], s[a + 8]), hypot(s[a + 1], s[a + 5], s[a + 9]), hypot(s[a + 2], s[a + 6], s[a + 10])) * 1.3 + .5; if (inside(this.camP, x, y, z, r)) { D.set(s.subarray(a, a + IN), o); o += IN; m.nv++; } else if (inside(this.sunP, x, y, z, r)) late[nl++] = a; }
    for (let i = 0; i < nl; i++) { D.set(s.subarray(late[i], late[i] + IN), o); o += IN; } m.ns = m.nv + nl; return o;
  }
  // ---------------------------------------------------------------- resources
  // light mode: adds up to three simpler copies of every model to the list
  simplify(list) { const chain = []; for (const m of [...list]) { const L = simpler(m); L.forEach((q, i) => { q.base = m.name; q.name = m.name + '#' + (i + 1); list.push(q); }); if (L.length) chain.push([m.name, L.map(q => [q.name, q.e])]); } return chain; }
  // the simplest copy that still looks right at this distance
  finer(m, T) { const c = m.c, e = this.eye, s = hypot(T[0], T[4], T[8]), d = max(1, hypot(T[0] * c[0] + T[1] * c[1] + T[2] * c[2] + T[3] - e[0], T[4] * c[0] + T[5] * c[1] + T[6] * c[2] + T[7] - e[1], T[8] * c[0] + T[9] * c[1] + T[10] * c[2] + T[11] - e[2]) - m.r * s * .5), k = this.lodK * s / d; let g = m; for (const l of m.lods) { if (l.e * k > (this.lodN || this.q.lod)) break; g = l; } return g; }
  loadMeshes(list, skins = null) {
    if (!skins) { const s = list.filter(m => this.skins && this.skins(m.name)); if (s.length) { this.loadMeshes(s, this.skins); list = list.filter(m => !s.includes(m)); } }
    const chain = this.q.lite && !skins ? this.simplify(list = list.slice()) : [];
    let nv = 0, ni = 0; for (const m of list) { nv += m.n; ni += m.m; }
    const vb = new ArrayBuffer(nv * 20), u16 = new Uint16Array(vb), i16 = new Int16Array(vb), u8 = new Uint8Array(vb), ib = new Uint32Array(ni); let v0 = 0, i0 = 0;
    for (const m of list) {
      for (let i = 0; i < m.n; i++) { const o = (v0 + i) * 10; u16[o] = m.pos[i * 3]; u16[o + 1] = m.pos[i * 3 + 1]; u16[o + 2] = m.pos[i * 3 + 2]; i16[o + 4] = m.nrm[i * 2]; i16[o + 5] = m.nrm[i * 2 + 1]; const b = o * 2 + 12; for (let k = 0; k < 4; k++) { u8[b + k] = m.col[i * 4 + k]; u8[b + 4 + k] = m.par[i * 4 + k]; } }
      for (let i = 0; i < m.m; i++) ib[i0 + i] = m.idx[i] + v0;
      this.meshes[m.name] = { name: m.base || m.name, first: i0 * 4, count: m.m, b0: m.bb.slice(0, 3), b1: [m.bb[3] - m.bb[0], m.bb[4] - m.bb[1], m.bb[5] - m.bb[2]], bb: m.bb, tex: m.tex || 1, skin: !!skins, data: new Float32Array(IN * 16), n: 0, off: 0, vao: null }; v0 += m.n; i0 += m.m;
    }
    for (const [n, L] of chain) { const b = this.meshes[n]; b.lods = L.map(([k, e]) => Object.assign(this.meshes[k], { e })); b.c = [0, 1, 2].map(i => b.b0[i] + b.b1[i] / 2); b.r = hypot(...b.b1) / 2; b.lods.forEach((l, i) => { l.low = b.lods[min(i + 1, b.lods.length - 1)]; }); b.low = b.lods[0]; }
    // near things first, so the depth test can skip whatever they hide
    const rank = n => /^(b_|s_)/.test(n) ? 5 : 1; this.order = Object.values(this.meshes).sort((a, b) => rank(a.name) - rank(b.name));
    this.tris = (this.tris || 0) + ni / 3; const vao = gl.createVertexArray(); for (const m of list) this.meshes[m.name].vao = vao; gl.bindVertexArray(vao); const B = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B); gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW);
    const at = (l, n, t, norm, off) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, norm, 20, off); }; at(0, 3, gl.UNSIGNED_SHORT, true, 0); at(1, 2, gl.SHORT, true, 8); at(2, 4, gl.UNSIGNED_BYTE, true, 12); at(3, 4, gl.UNSIGNED_BYTE, true, 16);
    if (skins) { const wb = new Uint8Array(nv * 8); let q = 0; for (const m of list) { wb.set(skins(m.name)(m), q * 8); q += m.n; } const W2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, W2); gl.bufferData(gl.ARRAY_BUFFER, wb, gl.STATIC_DRAW); gl.enableVertexAttribArray(11); gl.vertexAttribPointer(11, 4, gl.UNSIGNED_BYTE, false, 8, 0); gl.enableVertexAttribArray(12); gl.vertexAttribPointer(12, 4, gl.UNSIGNED_BYTE, true, 8, 4); }
    const I = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, I); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ib, gl.STATIC_DRAW);
    if (!this.iB) { this.iB = gl.createBuffer(); this.iCap = 0; this.iD = new Float32Array(IN * 1024); } for (let l = 4; l < 11; l++) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null);
  }
  makeBuffers() {
    const mk = (attrs) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (let i = 0; i < attrs; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, attrs * 16, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { v, b }; };
    this.bD = new Float32Array(384 * 48); this.bT = tex(48, 96, 'rgba32f', { filter: 'nearest' }); this.bN = 0; this.fxV = mk(4); this.lV = mk(2); this.dV = mk(2);
  }
  async makeTextures(tick) {
    const { det, fire } = this.q, p = this.p, mip = s => floor(Math.log2(s)) + 1, one = (pr, t, u, o) => { const f = fbo([t], null, o); target(f); pr.use(u); tri(); freeFbo(f); },
      // on slow cards piece by piece: the driver resets a card that is kept busy too long at once
      some = async (pr, t, u, o, k) => { if (!(this.speed >= 6)) return one(pr, t, u, o); for (let y = 0; y < k; y++) { const f = fbo([t], null, o); target(f); gl.enable(gl.SCISSOR_TEST); pr.use(u); for (let x = 0; x < k; x++) { gl.scissor(floor(x * f.w / k), floor(y * f.h / k), Math.ceil(f.w / k) + 1, Math.ceil(f.h / k) + 1); tri(); gl.flush(); } gl.disable(gl.SCISSOR_TEST); freeFbo(f); await tick(.75); } }; blend(null); gl.disable(gl.DEPTH_TEST);
    this.det = tex(det, det, 'rgba8', { layers: 8, mips: mip(det), wrap: 'repeat', filter: 'mip', aniso: 4 }); const H = tex(det, det, 'rgba16f', { wrap: 'repeat' });
    for (let l = 0; l < 8; l++) { await some(p.detH, H, { uL: l }, undefined, 2); await some(p.detN, this.det, { uH: H, uL: l, uN: det }, { layer: l }, 2); } gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.det.t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); freeTex(H);
    this.envT = tex(256, 256, 'rgba16f', { mips: 7, filter: 'mip' }); for (let m = 0; m < 7; m++) one(p.env, this.envT, { uR: m / 6 }, { mip: m });
    this.fire = tex(fire, fire, 'rgba8', { layers: 2 }); for (let l = 0; l < 2; l++) await some(p.fire, this.fire, { uSeed: l + 1 }, { layer: l }, 8);
    this.noise = tex(512, 512, 'rgba8', { mips: 10, wrap: 'repeat', filter: 'mip' }); one(p.noise, this.noise, {}); gl.bindTexture(gl.TEXTURE_2D, this.noise.t); gl.generateMipmap(gl.TEXTURE_2D);
    const cn = this.q.lite ? 256 : 512; this.cau = tex(cn, cn, 'rgba16f', { mips: Math.log2(cn) + 1, wrap: 'repeat', filter: 'mip' }); this.cauF = fbo([this.cau]);
  }
  // ---------------------------------------------------------------- the current track: geometry from view/worldmesh.js
  setGround(g) {
    if (this.gr) { gl.deleteVertexArray(this.gr.vao); gl.deleteBuffer(this.gr.vb); gl.deleteBuffer(this.gr.ib); } if (!g) { this.gr = null; return; }
    const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 56, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.gr = { vao, vb, ib, n: g.i.length, solid: g.solid ?? g.i.length };
  }
  drawGround(pr, all) { const g = this.gr; if (!g) return; gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, all ? g.n : g.solid, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); }
  setShadow(n) { if (this.sh) { freeTex(this.sh); freeFbo(this.shF); } this.sh = tex(n, n, 'd32', { compare: true, filter: 'linear' }); this.shF = fbo([], this.sh); this.shN = n; }
  resize(W, H) { // output size in device pixels
    const k = min(1, Math.sqrt((this.q.px || 1e9) / (W * H * this.q.scale ** 2))) * this.q.scale * this.dyn, w = max(320, Math.round(W * k)), h = max(180, Math.round(H * k)); if (this.q.lite) { const o = min(1, 1.25 * w / W); W = Math.round(W * o); H = Math.round(H * o); } if (this.W === W && this.H === H && this.w === w && this.h === h) return; this.W = W; this.H = H; this.w = w; this.h = h; if (this.canvas.width !== W) this.canvas.width = W; if (this.canvas.height !== H) this.canvas.height = H;
    if (this.T) { for (const k in this.T) freeTex(this.T[k]); for (const k in this.F) freeFbo(this.F[k]); for (const b of this.bl) { freeTex(b.t); freeFbo(b.f); } } const hw = (w + 1) >> 1, hh = (h + 1) >> 1;
    const T = this.T = { g0: tex(w, h, 'rgba8', { filter: 'nearest' }), g1: tex(w, h, 'rgba16f', { filter: 'nearest' }), g2: tex(w, h, 'r11g11b10', { filter: 'nearest' }), vel: tex(w, h, 'rg16f', { filter: 'nearest' }), d: tex(w, h, 'd32', { filter: 'nearest' }), ao0: tex(hw, hh, 'rg16f'), ao1: tex(hw, hh, 'rg16f'), fog: this.q.lite ? tex((hw + 1) >> 1, (hh + 1) >> 1, 'rgba16f') : tex(hw, hh, 'rgba16f'), lit: tex(w, h, 'rgba16f'), h0: tex(w, h, 'rgba16f'), h1: tex(w, h, 'rgba16f'), hdr: tex(w, h, 'rgba16f'), ds: tex(hw, hh, 'rg16f') };
    this.F = { g: fbo([T.g0, T.g1, T.g2, T.vel], T.d), ao0: fbo([T.ao0]), ao1: fbo([T.ao1]), fog: fbo([T.fog]), lit: fbo([T.lit]), h0: fbo([T.h0]), h1: fbo([T.h1]), hdr: fbo([T.hdr]), ds: fbo([T.ds]) };
    this.bl = []; let bw = hw, bh = hh; if (this.q.lite) { bw = (bw + 1) >> 1; bh = (bh + 1) >> 1; } for (let i = 0; i < 7 && min(bw, bh) > 4; i++) { const t = tex(bw, bh, 'rgba16f'); this.bl.push({ t, f: fbo([t]), w: bw, h: bh }); bw = (bw + 1) >> 1; bh = (bh + 1) >> 1; } this.reset = true;
  }
  // ---------------------------------------------------------------- submission
  begin() { for (const k in this.meshes) this.meshes[k].n = 0; this.fxN[0] = this.fxN[1] = this.fxN[2] = 0; this.lN = 0; this.dN = 0; this.bN = 0; }
  // fr: 16 bone matrices now, pv: the same a frame ago (flat arrays)
  body(name, now, prev, o) { const r = this.bN++; if (r >= 48) return; this.bD.set(now, r * 384); this.bD.set(prev, r * 384 + 192); this.mesh(name, ZERO, Object.assign({}, o, { vx: r, vy: 0, vz: 0 })); }
  // T: 3x4 transform. o: flash, glow, burn, wobble, seed, hero, vx, vy, vz (movement since last frame)
  mesh(name, T, o = null) {
    let m = this.meshes[name]; if (!m) { if (!this.warned) this.warned = {}; if (!this.warned[name]) { this.warned[name] = 1; console.warn('missing mesh ' + name); } return; } if (m.lods && this.q.lite && this.eye) m = this.finer(m, T); let i = m.n * IN; if (i + IN > m.data.length) { const d = new Float32Array(m.data.length * 2); d.set(m.data); m.data = d; } const d = m.data; m.n++; for (let k = 0; k < 12; k++) d[i + k] = T[k];
    if (o) { d[i + 12] = o.vx || 0; d[i + 13] = o.vy || 0; d[i + 14] = o.vz || 0; d[i + 15] = o.fade !== undefined && o.fade < 1 ? -1 - o.fade : (o.flash || 0); d[i + 16] = o.glow === undefined ? 1 : o.glow; d[i + 17] = o.burn || 0; d[i + 18] = o.wobble || 0; d[i + 19] = min(o.seed || 0, 0.99) + (o.hero ? 1 : 0); }
    if (!o) { d[i + 12] = d[i + 13] = d[i + 14] = d[i + 15] = 0; d[i + 16] = 1; d[i + 17] = d[i + 18] = d[i + 19] = 0; } const c = o && o.tint, q = o && o.tint2; d[i + 20] = c ? c[0] : 1; d[i + 21] = c ? c[1] : 1; d[i + 22] = c ? c[2] : 1; d[i + 24] = q ? q[0] : 1; d[i + 25] = q ? q[1] : 1; d[i + 26] = q ? q[2] : 1;
  }
  fx(layer, type, x, y, z, hw, hh, rot, age, r, g, b, a, seed = 0, p1 = 0, p2 = 0, soft = -1) {
    let A = this.fxA[layer], i = this.fxN[layer]++ * FXN; if (i + FXN > A.length) { const n = new Float32Array(A.length * 2); n.set(A); A = this.fxA[layer] = n; }
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = type; A[i + 4] = hw; A[i + 5] = hh; A[i + 6] = rot; A[i + 7] = age; A[i + 8] = r; A[i + 9] = g; A[i + 10] = b; A[i + 11] = a; A[i + 12] = seed; A[i + 13] = p1; A[i + 14] = p2; A[i + 15] = soft;
  }
  light(x, y, z, rad, r, g, b, air = 1) { if (this.lN >= 256) return; const i = this.lN++ * 8, A = this.lA; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = rad; A[i + 4] = r; A[i + 5] = g; A[i + 6] = b; A[i + 7] = air; }
  distort(x, y, z, rad, k, type = 0, seed = 0) { if (this.dN >= 64) return; const i = this.dN++ * 8, A = this.dA; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = rad; A[i + 4] = k; A[i + 5] = type; A[i + 6] = seed; A[i + 7] = 0; }
  // ---------------------------------------------------------------- frame
  drawMeshes(pr, shadow, skin = false) {
    if (skin) { if (!this.bN) return; pr.set({ uBones: this.bT }); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.iB); const u = pr.u; let cur = null;
    for (const m of this.order) { const cnt = shadow ? m.ns : m.nv; if (!m.n || !cnt || m.skin !== skin || (shadow && m.name.startsWith('z_'))) continue; if (m.vao !== cur) gl.bindVertexArray(cur = m.vao); for (let l = 0; l < 7; l++) gl.vertexAttribPointer(4 + l, 4, gl.FLOAT, false, IN * 4, m.off + l * 16); gl.uniform3fv(u.uB0.l, m.b0); gl.uniform3fv(u.uB1.l, m.b1); if (!shadow) gl.uniform1f(u.uTexS.l, m.tex); const s = shadow && this.q.lite && m.low || m; gl.drawElementsInstanced(gl.TRIANGLES, s.count, gl.UNSIGNED_INT, s.first, cnt); }
    gl.bindVertexArray(null);
  }
  render(cam, E, time, dt) {
    this.eye = cam.eye; this.lodK = 360 / Math.tan(cam.fov / 2); if (this.want && this.swap() && this.onswap) this.onswap();
    if (this.mute) return; // tests that only need the logic
    const { p, T, F, w, h } = this, fr = this.frame++, tq = this.timerStart(); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true);
    // matrices
    const asp = w / h, near = 0.6, far = E.far || 160; perspective(this.P, cam.fov, asp, near, far); lookAt(this.V, cam.eye, cam.at, cam.up); mul4(this.VPn, this.P, this.V); this.PJ.set(this.P);
    const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = floor(i / b); } return r; }, jx = (hal((fr % 8) + 1, 2) - 0.5) * 2 / w, jy = (hal((fr % 8) + 1, 3) - 0.5) * 2 / h; this.PJ[8] = jx; this.PJ[9] = jy; mul4(this.VP, this.PJ, this.V); inv4(this.IVP, this.VP); if (this.reset || cam.cut) { this.PVP.set(this.VPn); }
    const V3 = this.V, CR = [V3[0], V3[4], V3[8]], CU = [V3[1], V3[5], V3[9]], Z = [near, far], px = [1 / w, 1 / h];
    // instances
    if (this.bN) { gl.bindTexture(gl.TEXTURE_2D, this.bT.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 48, this.bN * 2, gl.RGBA, gl.FLOAT, this.bD, 0); }
    const sea = E.sea || [0, 0, .1, 0], sp = E.spot, water = { uCau: this.cau, uSea: sea, uSpP: sp ? sp.p : [0, 0, 0, 1], uSpD: sp ? sp.d : [1, 0, 0, .9], uSpC: sp ? sp.c : [0, 0, 0, 0] }; if (sea[0] > 0 || sea[1] > 0) if (!this.q.lite || fr % 2 === 0 || this.reset) { gl.disable(gl.DEPTH_TEST); blend(null); target(this.cauF); p.cau.use({ uTime: time }); tri(); gl.bindTexture(gl.TEXTURE_2D, this.cau.t); gl.generateMipmap(gl.TEXTURE_2D); }
    // shadow map, snapped to texels
    const L = E.L, c = E.focus || [cam.at[0], cam.at[1], -8], hx = E.shX || 34, hy = E.shY || 24, hz = E.shZ || 15; lookAt(this.SV, [c[0] + L[0] * 80, c[1] + L[1] * 80, c[2] + L[2] * 80], c, [0, 1, 0.01]); let r = 0, u = 0, z0 = 1e9, z1 = -1e9; const s = this.SV; for (let i = 0; i < 8; i++) { const x = (i & 1 ? hx : -hx), y = (i & 2 ? hy : -hy), z = (i & 4 ? hz : -hz); r = max(r, Math.abs(s[0] * x + s[4] * y + s[8] * z)); u = max(u, Math.abs(s[1] * x + s[5] * y + s[9] * z)); const d = s[2] * x + s[6] * y + s[10] * z; z0 = min(z0, d); z1 = max(z1, d); }
    const tx = 2 * r / this.shN, ty = 2 * u / this.shN, ox = s[0] * c[0] + s[4] * c[1] + s[8] * c[2], oy = s[1] * c[0] + s[5] * c[1] + s[9] * c[2], sx = ox - Math.round(ox / tx) * tx, sy = oy - Math.round(oy / ty) * ty; ortho(this.SP, -r - sx, r - sx, -u - sy, u - sy, 80 - z1 - 6, 80 - z0 + 2); mul4(this.SVP, this.SP, this.SV);
    let tot = 0; for (const k in this.meshes) tot += this.meshes[k].n; if (this.iD.length < tot * IN) this.iD = new Float32Array(tot * IN * 2); let o = 0; if (this.q.lite) { let n = 0; for (const k in this.meshes) { const m = this.meshes[k]; if (m.n) n += (m.nv || 0) * m.count / 3; } this.lodN = max(10, min(24, (this.lodN || this.q.lod) * (n > 150000 ? 1.04 : n < 90000 ? .985 : 1))); this.camP = planes(this.VPn); this.sunP = planes(this.SVP); } for (const k in this.meshes) { const m = this.meshes[k]; if (!m.n) continue; m.off = o * 4; if (this.q.lite && !m.skin) { o = this.cull(m, o); continue; } m.nv = m.ns = m.n; this.iD.set(m.data.subarray(0, m.n * IN), o); o += m.n * IN; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.iB); if (this.iCap < o) { this.iCap = max(o * 2, 4096); } gl.bufferData(gl.ARRAY_BUFFER, this.iCap * 4, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.iD, 0, o);
    target(this.shF); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); blend(null); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.disable(gl.CULL_FACE); p.shadow.use({ uVP: this.SVP, uTime: time }); this.drawMeshes(p.shadow, true); p.ssk.use({ uVP: this.SVP, uTime: time }); this.drawMeshes(p.ssk, true, true); if (this.gr) { p.gsh.use({ uVP: this.SVP }); this.drawGround(p.gsh, false); } gl.disable(gl.POLYGON_OFFSET_FILL);
    // g-buffer
    target(F.g); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 1, 0]); gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 3, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    p.gbuf.use({ uVP: this.VP, uVPn: this.VPn, uPVP: this.PVP, uTime: time, uDet: this.det, uNoise: this.noise, uCam: cam.eye }); this.drawMeshes(p.gbuf, false); p.gsk.use({ uVP: this.VP, uVPn: this.VPn, uPVP: this.PVP, uTime: time, uDet: this.det, uNoise: this.noise, uCam: cam.eye }); this.drawMeshes(p.gsk, false, true); if (this.gr) { gl.disable(gl.CULL_FACE); p.grd.use({ uVP: this.VP, uVPn: this.VPn, uPVP: this.PVP, uTime: time, uDet: this.det, uNoise: this.noise, uCam: cam.eye, uWet: E.wet || 0, uNight: E.night || 0, uScr: E.scroll || 0 }); this.drawGround(p.grd, true); } gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    // occlusion
    target(F.ao0); if (this.q.ao) { p.ao.use({ uD: T.d, uN: T.g1, uIVP: this.IVP, uPx: px, uZ: Z, uF: 0.5 / Math.tan(cam.fov / 2), uFrame: fr }); tri(); target(F.ao1); p.aob.use({ uT: T.ao0, uDir: [2 / w, 0] }); tri(); target(F.ao0); p.aob.set({ uT: T.ao1, uDir: [0, 2 / h] }); tri(); } else { p.ao.use({ uD: T.d, uN: T.g1, uIVP: this.IVP, uPx: px, uZ: Z, uF: 0, uFrame: fr }); tri(); }
    // volumetric light
    const sh = { uSh: this.sh, uSVP: this.SVP, uShT: 1 / this.shN }; target(F.fog); p.fog.use(Object.assign({ uD: T.d, uNoise: this.noise, uIVP: this.IVP, uCam: cam.eye, uFogA: E.fogA, uFogK: E.fogK, uFog: E.fog, uTime: time, uFrame: fr, uWind: E.wind || [1, 0.3], uL: L }, sh, water)); tri();
    // surfaces lit by sun, fill, sky
    target(F.lit); p.light.use(Object.assign({ uG0: T.g0, uG1: T.g1, uG2: T.g2, uD: T.d, uAO: T.ao0, uEnv: this.envT, uNoise: this.noise, uIVP: this.IVP, uCam: cam.eye, uL: L, uKey: E.key, uSky: E.sky, uGnd: E.gnd, uFillD: E.fillD, uFill: E.fill, uRim: E.rim, uEnvK: E.envK, uEnvS: E.envS, uEnvR: E.envR, uFrame: fr, uTime: time, uDeep: E.deep || [1, 1, 1, 50], uSkZ: E.skZ || [.01, .015, .03], uSkH: E.skH || [.04, .05, .08], uSkK: E.skK || [.1, .1, .12], uSkC: E.skC || [1, 1, 1], uSkS: E.skS || [0, 0, 1, .002], uSkM: E.skM || [0, 0, 1, 0], uPrev: fr & 1 ? T.h0 : T.h1, uPVPc: this.PVP, uVPc: this.VPn, uRf: this.reset ? [0, 0] : [E.refl || 0, E.reflK || 0], uFar: E.far3 || E.skH || [0, 0, 0], uFarK: E.farK || 0 }, sh, water)); tri();
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.ONE); p.fogup.use({ uT: T.fog, uAO: T.ao0, uD: T.d, uPx: this.q.lite ? [1 / T.fog.w, 1 / T.fog.h] : [2 / w, 2 / h], uZ: Z }); tri();
    // point lights
    if (this.lN) { blend('add'); gl.bindVertexArray(this.lV.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.lV.b); gl.bufferData(gl.ARRAY_BUFFER, this.lA.subarray(0, this.lN * 8), gl.DYNAMIC_DRAW); p.pl.use({ uV: this.V, uPr: [this.P[0], this.P[5]], uG0: T.g0, uG1: T.g1, uD: T.d, uAO: T.ao0, uFogT: T.fog, uIVP: this.IVP, uCam: cam.eye, uPx: px, uAir: E.air ?? 0.008 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.lN); gl.bindVertexArray(null); }
    // temporal resolve
    blend(null); const a = fr & 1, hO = a ? F.h1 : F.h0, tO = a ? T.h1 : T.h0, tI = a ? T.h0 : T.h1; target(hO); p.taa.use({ uC: T.lit, uH: tI, uVel: T.vel, uD: T.d, uPx: px, uReset: this.reset || cam.cut ? 1 : 0 }); tri(); this.reset = false;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, hO.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.hdr.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    // sprites, beams, particles
    target(F.hdr); blend('pre'); p.fx.use({ uVP: this.VPn, uCam: cam.eye, uCR: CR, uCU: CU, uD: T.d, uNoise: this.noise, uFire: this.fire, uPx: px, uZ: Z, uTime: time, uAmb: E.sky, uKeyC: E.key }); gl.bindVertexArray(this.fxV.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.fxV.b);
    for (let l = 0; l < 3; l++) if (this.fxN[l]) { gl.bufferData(gl.ARRAY_BUFFER, this.fxA[l].subarray(0, this.fxN[l] * FXN), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.fxN[l]); } gl.bindVertexArray(null);
    target(F.ds); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (this.dN) { blend('add'); p.dist.use({ uVP: this.VPn, uCR: CR, uCU: CU, uNoise: this.noise, uTime: time }); gl.bindVertexArray(this.dV.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.dV.b); gl.bufferData(gl.ARRAY_BUFFER, this.dA.subarray(0, this.dN * 8), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.dN); gl.bindVertexArray(null); }
    // bloom
    blend(null); let src = T.hdr; this.bl.forEach((b, i) => { target(b.f); p.down.use({ uT: src, uPx: [1 / src.w, 1 / src.h], uFirst: i === 0 ? 1 : 0 }); tri(); src = b.t; }); blend('add'); for (let i = this.bl.length - 1; i > 0; i--) { const b = this.bl[i], t = this.bl[i - 1]; target(t.f); p.up.use({ uT: b.t, uPx: [1 / b.w, 1 / b.h], uK: E.bloomSpread ?? 0.85 }); tri(); }
    // grade and output
    blend(null); target(null, this.W, this.H); p.final.use({ uT: T.hdr, uB: this.bl[0].t, uDs: T.ds, uPx: px, uRes: [this.W, this.H], uTint: E.tint || [1, 1, 1], uLift: E.lift || [0, 0, 0], uExp: E.exp ?? 1, uBl: (E.bloom ?? 0.10) / 3, uCa: E.ca ?? 1, uVig: E.vig ?? 0.45, uSat: E.sat ?? 1.08, uCon: E.con ?? 1.06, uGrain: E.grain ?? 0.022, uTime: time, uFade: E.fade ?? 1, uFlash: E.flash || 0, uFlashC: E.flashC || [1, 1, 1], uCrt: E.crt ? 1 : 0, uSharp: E.sharp ?? 0.55, uWob: E.wob || 0 }); tri();
    this.PVP.set(this.VPn); this.timerEnd(tq);
  }
  timerStart() { const t = caps.timer; if (!t) return null; this.tq = this.tq || []; while (this.tq.length && gl.getQueryParameter(this.tq[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.tq.shift(); if (!gl.getParameter(t.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.stats.gpu += (ms - this.stats.gpu) * 0.1; this.stats.last = ms; } gl.deleteQuery(q); } if (this.tq.length > 6) return null; const q = gl.createQuery(); gl.beginQuery(t.TIME_ELAPSED_EXT, q); return q; }
  timerEnd(q) { if (q) { gl.endQuery(caps.timer.TIME_ELAPSED_EXT); this.tq.push(q); } }
}
export { caps };
