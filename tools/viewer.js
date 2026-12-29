// Model viewer entry, used by tools/view.mjs only.
import { Renderer } from '../src/gfx/renderer.js'; import { inflate, unpack } from '../src/gfx/assets.js'; import { caps } from '../src/gfx/gl.js'; import { Actor, skinOf } from '../src/view/actor.js'; import { KIND } from '../src/gfx/ground.js'; import { HEROES, FOES } from '../src/sim/moves.js'; import { trs } from '../src/core/math.js';
const V = window.V = { Actor, KIND, trs };
(async () => {
  try {
    if (!caps.ok) throw new Error(caps.err); const R = V.R = new Renderer({ quality: 'high' }); R.skins = n => skinOf(n); await R.init(unpack(await inflate(document.getElementById('assets').textContent)), async () => { }); R.resize(innerWidth, innerHeight);
    const quad = (k, c, x0, x1, y0, y1) => { const v = [], q = (x, y) => v.push(x, y, 0, 0, 0, 1, x, y, 0, k, ...c, 0); q(x0, y0); q(x1, y0); q(x1, y1); q(x0, y1); return { v: new Float32Array(v), i: new Uint32Array([0, 1, 2, 0, 2, 3]) }; }; R.setGround(quad(KIND.PAVE, [.3, .3, .32], -60, 60, -30, 60));
    const N = v => { const l = Math.hypot(...v); return v.map(x => x / l); }; V.E = { L: N([-.5, -.6, .75]), key: [4.2, 3.9, 3.4], sky: [.32, .38, .5], gnd: [.2, .18, .16], fillD: N([.8, -.3, .3]), fill: [.4, .5, .7], rim: [.5, .6, .8], envK: [2.4, 2.4, 2.2], envS: [.5, .6, .8], envR: [.5, .5, .5], fogA: [0, 0, 0], fogK: [0, 0, 0], fog: [0, 0, 5, .5], exp: 1, bloom: .2, sat: 1.1, con: 1.05, skZ: [.1, .15, .25], skH: [.3, .35, .4], far: 200, shX: 16, shY: 8, shZ: 8 };
    // list: [{k: actor kind or null, m: static model, ...state}]
    V.show = (list, cam, o = {}) => { const A = list.map(s => s.k ? new Actor(s.k) : null); for (let i = 0; i < (o.n || 10); i++) { R.begin(); list.forEach((s, j) => { if (A[j]) { A[j].update(Object.assign({ x: 0, y: 0, yaw: 0 }, s), .016); const H = HEROES[s.k] || FOES[s.k] || {}, T = HEROES[s.k] ? H.tint : H.tint && H.tint[s.c || 0]; A[j].draw(R, Object.assign({ hero: 0 }, T ? { tint: T[0], tint2: T[1] } : {}, s.o)); if (A[j].D && s.wm !== 0) R.mesh(s.wm || 'i_' + s.weapon, A[j].D, s.wo || null); } else R.mesh(s.m, trs(s.x || 0, s.y || 0, s.z || 0, s.yaw || 0, 0, 0, s.s || 1), s.o || null); }); (o.lights || []).forEach(l => R.light(...l)); R.render(Object.assign({ up: [0, 0, 1], fov: .5, cut: i === 0 }, cam), Object.assign({}, V.E, o.E || {}, { focus: cam.at }), 3 + i * .016, .016); } };
    window.__ready = true;
  } catch (e) { window.__err = String(e.stack || e); }
})();
