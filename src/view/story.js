// Plays the scenes of the story with the same people, places and light as the fights.
import { FX } from '../gfx/renderer.js'; import { Actor } from './actor.js'; import { rnd } from './particles.js'; import { TALE, VOICE } from './tale.js'; import { C } from './ui.js'; import { HEROES, FOES } from '../sim/moves.js'; import { STAGES } from '../sim/stages.js';
import { trs, mulT, sin, cos, min, max, sat, lerp, floor, exp, PI, smooth } from '../core/math.js';
const CPS = 46;
export class Story {
  constructor(S, ui, snd) { this.S = S; this.ui = ui; this.snd = snd; this.done = true; }
  play(name) { this.shots = TALE[name]; this.name = name; this.wet = name === 'rain' || name === 'last' ? 1 : 0; this.i = -1; this.done = false; this.A = {}; this.next(); }
  next() { this.i++; if (this.i >= this.shots.length) { this.done = true; return; } this.shot(this.shots[this.i]); }
  shot(q) {
    const S = this.S, prev = this.q; this.q = q; if (S.id !== q.set || this.fresh) { S.load(q.set); this.fresh = false; } S.fx.clear(); S.gloom = 0; this.t = 0; this.li = 0; this.lt = 0; this.bl = -1; this.cam = null; this.white = 0; this.near = null; this.W = { S: STAGES.find(s => s.id === q.set) || { id: q.set }, cam: q.x, t: 0, ents: [], things: [], items: [], shots: [], fires: [], rings: [], haz: [], beasts: [], drops: [], storm: null, hush: 0, pl: [null, null], foes: () => [], heroes: () => [], D: 7.4, wind: 0 };
    const keep = prev && prev.set === q.set ? this.P : {}; this.P = {}; for (const id in q.cast) { const [x, y, f, pose] = q.cast[id], o = keep && keep[id]; this.P[id] = { id, x, y, f, pose, a: o ? o.a : new Actor(id), s: {} }; } this.say();
    // let smoke and dust settle in before anybody looks
    for (let i = 0; i < 40; i++) { S.R.begin(); S.fx.update(.1); S.set.draw(S.R, S.t += .1, q.x, this.W, S.fx, .1); if (this.wet) this.rain(.05); }
  }
  // it is raining. k: how hard
  rain(dt, k = 1) { const fx = this.S.fx, c = this.S.cam.at[0] || this.q.x; for (let i = 0; i < 260 * dt * k; i++) { const y = rnd(-7, 12); fx.add({ k: FX.NEEDLE, rain: 1, x: c + rnd(-15, 16), y, z: rnd(8, 12), vx: -4, vz: -27, life: .42, s0: .42, s1: .42, w: .016, r: .55, g: .72, b: .95, a: .42, layer: 1 }); } for (let i = 0; i < 70 * dt * k; i++) { const x = c + rnd(-11, 11), y = rnd(-3, 8); fx.add({ k: FX.RING, flat: 1, x, y, z: this.q.set === 'sea' && (x < 4 || x > 30 || y < .8 || y > 5.6) ? -.58 : .05, s0: .04, s1: .34, life: .35, r: .5, g: .6, b: .7, a: .5, p1: .2, ease: 1 }); } }
  say() { const l = this.q.lines[this.li]; if (!l) return this.next(); this.lt = 0; this.bl = -1; const o = l[2] || {}; for (const k in o) if (this.P[k]) this.P[k].pose = o[k]; if (o.cam) this.near = o.cam; if (o.fx === 'white') this.white = 1; }
  get line() { return this.q.lines[this.li]; }
  ok() { const l = this.line; if (!l) return; const n = l[1].length; if (this.lt * CPS < n && this.lt < 90) { this.lt = 99; return; } this.li++; this.snd('page'); if (this.li >= this.q.lines.length) this.next(); else this.say(); }
  // people and place. o: camera and light set by somebody else (the finale)
  scene(dt, o = {}) {
    const S = this.S, R = S.R, q = this.q, fx = S.fx; S.t += dt; this.t += dt; this.W.t += dt; S.flash = 0; if (this.wet) this.rain(dt, this.wet); fx.update(dt); R.begin(); S.set.draw(R, S.t, q.x, this.W, fx, dt); const l = this.line, who = l && l[0], talking = l && this.lt * CPS < l[1].length;
    for (const id in this.P) {
      const p = this.P[id], a = p.a, s = p.s, H = HEROES[id], F = FOES[id], pp = p.pose, br = pp === 'brolly'; s.x = p.x; s.y = p.y; s.z = 0; s.yaw = p.f > 0 ? -.55 : PI + .55; if (pp === 'doze') s.yaw = p.f > 0 ? -.1 : PI + .1; s.still = br ? 'hips' : pp; s.move = null; s.t = pp === 'taunt' ? (S.t * .5) % 1 : 0; s.size = H ? H.size || 1 : F.size || 1; s.talk = who === id && talking ? 1 : 0; s.fast = 9; s.turn = 6; s.wind = q.set === 'barge' ? -2 : q.set === 'loft' ? -1 : 0; a.update(s, dt); const t = H ? H.tint : F.tint && F.tint[0]; a.draw(R, t ? { tint: t[0], tint2: t[1] } : null); const w = H ? H.hold : F.hold;
      if (br) { const h = a.hand(-1); R.mesh('i_brollyo', trs(h[3], h[7] + .05, h[11] + .35, 0, -PI / 2 + .16, 0, 1.05), null); } else if (w && !(id === 'pim' && q.brolly)) { if (pp === 'sitK') R.mesh('i_' + w, trs(p.x + p.f * 1.1, p.y - 1.1, .14, p.f > 0 ? .3 : PI - .3, 0, 0, 1), null); else R.mesh('i_' + w, mulT(a.F[1], trs(-.36, .1, -.1, .5, -1.15, 0, s.size * .9)), null); }
      const k = o.k ?? 1; R.light(p.x, p.y - 2.8, 3.6, 5.6, 5 * k, 4.4 * k, 3.8 * k, 0);
    }
    if (q.sprout) { const u = smooth(0, 1, sat((this.t - 1) / 5)); R.mesh('d_fern', trs(q.sprout[0], q.sprout[1], .02, this.t * .04, 0, 0, .06 + .5 * u), { tint: [.16, .40, .06], wobble: .1 }); R.light(q.sprout[0], q.sprout[1] - .8, 2, 4, 5 * u, 10 * u, 3 * u); } if (o.draw) o.draw(R); fx.draw(R, q.x, 0, dt);
    const u = smooth(0, 1, sat(this.t / 9)), T = this.near || (q.to ? q.cam.map((v, i) => lerp(v, q.to[i], u)) : q.cam); let c = [...T]; const sp = this.P[who]; c[5] -= sp ? .35 : 0; if (sp && !this.near && !q.to) { c[0] += (sp.x - c[3]) * .22; c[1] += .8; c[3] += (sp.x - c[3]) * .34; } if (o.cam) c = o.cam; const m = this.cam; if (!m) { this.cam = c; S.cam.cut = true; } else { const k = 1 - exp(-dt * 2.2); for (let i = 0; i < 7; i++) m[i] += (c[i] - m[i]) * k; } const e = this.cam, b = sin(this.t * .5) * .05, sh = fx.shake * (S.shakeK || 0) * .22; S.cam.eye = [e[0] + b + rnd(-sh, sh), e[1], e[2] + b * .5 + rnd(-sh, sh)]; S.cam.at = [e[3], e[4], e[5]]; S.cam.fov = e[6] * max(1, 1.55 / (R.W / R.H));
    this.white = max(0, this.white - dt * .7); S.render(dt, { fade: (o.fade ?? 1) * sat(this.t * 2.5), flash: this.white, E: o.E || (this.wet ? wetLight(S.set.E, q.set) : undefined) });
  }
  // text over the picture. I.go: next line, I.skip: how long the skip button has been held (0..1)
  text(dt, keys, skip) {
    const ui = this.ui, g = ui.g, W = ui.W, l = this.line; ui.rect(0, 0, W, 46, '#0b0f26'); ui.rect(0, 674, W, 46, '#0b0f26'); if (!l) return; this.lt += dt; const n = l[1].length, ch = floor(this.lt * CPS), v = VOICE[l[0]], b = floor(this.lt * 12); if (ch < n && b !== this.bl) { this.bl = b; if (l[1][ch] !== ' ') this.snd(v ? 'talk' + floor(Math.random() * 3) : 'type', v ? { base: 'talk0', rate: v[1] } : {}); }
    const w = min(980, W - 60), x = (W - w) / 2, sz = 23, h = 46 + ui.wrap(l[1], 0, 0, w - 90, sz, { measure: true, lh: 33 }), y = 668 - h;
    if (v) { ui.card(x, y, w, h); { const z = 25, nw = ui.width(v[0], z, true) + 40; ui.rect(x + 28, y - 22, nw, 38, v[2], 12); ui.brush(x + 32, y - 18, nw - 8, 30, 9, 1.6, 'rgba(253,244,220,.8)'); ui.text(v[0], x + 48, y + 6, z, { big: true, c: C.cream }); } ui.wrap(l[1], x + 40, y + 44, w - 90, sz, { chars: ch, lh: 33 }); } else { ui.card(x, y, w, h, { k: 14, c: C.ink }); ui.wrap(l[1], x + 40, y + 40, w - 90, sz, { chars: ch, lh: 33, c: C.cream }); }
    if (ch >= n && floor(ui.t * 2.4) % 2) { g.fillStyle = v ? C.red : C.gold; g.beginPath(); g.moveTo(x + w - 34, y + h - 24); g.lineTo(x + w - 18, y + h - 24); g.lineTo(x + w - 26, y + h - 13); g.fill(); }
    ui.text(keys, 24, 703, 14, { c: '#8d90a8' }); if (skip > 0) ui.rect(24, 710, 200 * skip, 4, C.gold, 2);
  }
}
// the light under a wet sky; on the last evening the sun comes in underneath it
export function wetLight(E, set) {
  const sun = set === 'sea' ? 1 : set === 'loft' ? .7 : .25, m = (a, b, k = .82) => a.map((v, i) => lerp(v, b[i], k)), L = [-.62, -.42, .40], n = Math.hypot(...L);
  return { L: m(E.L, L.map(v => v / n), .9), key: m(E.key, [1.4 + 3.2 * sun, 1.5 + 1.5 * sun, 1.7 + .1 * sun]), sky: m(E.sky, [.30, .38, .50]), gnd: m(E.gnd, [.13, .14, .14]), skZ: m(E.skZ, [.07, .10, .17]), skH: m(E.skH, [.36 + .55 * sun, .42 + .14 * sun, .50 - .10 * sun]), skK: m(E.skK || [0, 0, 0], [.32 + .3 * sun, .36 + .1 * sun, .42]), skS: [E.skS[0] * .2, .75, E.skS[2], .012], fogA: m(E.fogA, [.20, .24, .28]), fogK: m(E.fogK, [.10 + .14 * sun, .10 + .06 * sun, .10]), far3: m(E.far3, [.34 + .2 * sun, .38 + .06 * sun, .42]), farK: max(E.farK, .010), exp: lerp(E.exp, 1.0, .7), wet: 1 };
}
void cos; void min; void floor;
