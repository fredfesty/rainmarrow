// Plays the scenes of the story with the same people, places and light as the fights.
import { FX } from '../gfx/renderer.js'; import { Actor } from './actor.js'; import { rnd } from './particles.js'; import { TALE, VOICE } from './tale.js'; import { C } from './ui.js'; import { HEROES, FOES } from '../sim/moves.js'; import { STAGES } from '../sim/stages.js';
import { trs, mulT, sin, cos, min, max, sat, lerp, floor, exp, PI, smooth } from '../core/math.js';
const CPS = 46;
export class Story {
  constructor(S, ui, snd) { this.S = S; this.ui = ui; this.snd = snd; this.done = true; }
  play(name) { this.shots = TALE[name]; this.name = name; this.i = -1; this.done = false; this.A = {}; this.next(); }
  next() { this.i++; if (this.i >= this.shots.length) { this.done = true; return; } this.shot(this.shots[this.i]); }
  shot(q) {
    const S = this.S, prev = this.q; this.q = q; if (S.id !== q.set || this.fresh) { S.load(q.set); this.fresh = false; } S.fx.clear(); this.t = 0; this.li = 0; this.lt = 0; this.bl = -1; this.fade = 0; this.cam = null; this.white = 0; this.sleep = 0; this.near = null; this.W = { S: STAGES.find(s => s.id === q.set) || { id: q.set }, cam: q.x, t: 0, ents: [], things: [], items: [], shots: [], fires: [], rings: [], haz: [], pl: [null, null], foes: () => [], heroes: () => [], D: 6, wind: 0, dry: this.name === 'dawn' };
    const keep = prev && prev.set === q.set ? this.P : {}; this.P = {}; for (const id in q.cast) { const [x, y, f, pose] = q.cast[id], o = keep && keep[id]; this.P[id] = { id, x, y, f, pose, a: o ? o.a : new Actor(id), s: {} }; } const B = S.set; if (q.set === 'belfry') { B.tongue = q.bell === 2; B.haze = 1; B.ang = 0; B.vel = q.swing ? 3.2 : 0; } this.say();
    // let smoke, rain and snow settle in before anybody looks
    for (let i = 0; i < 40; i++) { S.R.begin(); S.fx.update(.1); S.set.draw(S.R, S.t += .1, q.x, this.W, S.fx, .1); }
  }
  say() { const l = this.q.lines[this.li]; if (!l) return this.next(); this.lt = 0; this.bl = -1; const o = l[2] || {}; for (const k in o) if (this.P[k]) this.P[k].pose = o[k]; if (o.cam) this.near = o.cam; if (o.fx === 'white') this.white = 1; if (o.fx === 'fade') this.sleep = 1; if (o.fx === 'pollen') this.snd('sneeze'); this.pol = o.fx === 'pollen' ? 1 : 0; }
  get line() { return this.q.lines[this.li]; }
  ok() { const l = this.line; if (!l) return; const n = l[1].length; if (this.lt * CPS < n && this.lt < 90) { this.lt = 99; return; } this.li++; this.snd('page'); if (this.li >= this.q.lines.length) this.next(); else this.say(); }
  // people and place. free: camera and light set by somebody else (the finale)
  scene(dt, o = {}) {
    const S = this.S, R = S.R, q = this.q, fx = S.fx; S.t += dt; this.t += dt; this.W.t += dt; S.flash = 0; fx.update(dt); R.begin(); S.set.draw(R, S.t, q.x, this.W, fx, dt); const l = this.line, who = l && l[0], talking = l && this.lt * CPS < l[1].length;
    for (const id in this.P) { const p = this.P[id], a = p.a, s = p.s, H = HEROES[id]; const lie = p.pose === 'doze'; s.x = p.x; s.y = p.y; s.z = 0; const pp = p.pose; s.yaw = (p.f > 0 ? -.55 : PI + .55); if (lie) s.yaw = p.f > 0 ? -.1 : PI + .1; s.still = pp; s.move = null; s.t = 0; s.size = H ? H.size || 1 : FOES[id].size || 1; s.talk = who === id && talking ? 1 : 0; s.fast = 9; s.turn = 6; s.wind = q.set === 'train' ? -2.5 : 0; if (id === 'snooze') s.yaw = PI + .7; a.update(s, dt); const t = H && H.tint; a.draw(R, t ? { tint: t[0], tint2: t[1] } : null); R.light(p.x, p.y - 2.8, 3.6, 5.6, 5 * (o.k ?? 1), 4.4 * (o.k ?? 1), 3.8 * (o.k ?? 1), 0); }
    if (q.tongue) { R.mesh('d_tongue', trs(q.tongue[0], q.tongue[1], .55, .2, PI / 2 - .25, 0, .95), null); R.light(q.tongue[0], q.tongue[1] - 1.5, 2.4, 5, 16, 10, 4); } const ct = q.coatAt || (q.coat ? [2.4, 2.8, .32] : null); if (ct) R.mesh('i_coat', trs(ct[0], ct[1], ct[2], .15, 0, 0, q.coat ? 1.15 : 1), null);
    if (this.pol) for (let i = 0; i < 3; i++) if (Math.random() < dt * 40) fx.add({ k: FX.SMOKE, x: q.x + rnd(-5, 3), y: rnd(1, 5), z: rnd(.3, 2.4), vx: -.8, vz: .5, life: 2, s0: .8, s1: 2.4, r: 1, g: .74, b: .12, a: .5, rot: rnd(6) }); fx.draw(R, q.x, 0, dt);
    const u = smooth(0, 1, sat(this.t / 9)), T = this.near || (q.to ? q.cam.map((v, i) => lerp(v, q.to[i], u)) : q.cam); let c = [...T]; c[5] -= .5; if (this.P.bo && q.set !== 'belfry' && !q.coat && !this.near) { c[0] -= .7; c[3] -= .7; } const sp = this.P[who]; if (sp && !this.near && !q.to) { c[0] += (sp.x - c[3]) * .22; c[1] += .8; c[3] += (sp.x - c[3]) * .34; } if (o.cam) c = o.cam; const m = this.cam; if (!m) { this.cam = c; S.cam.cut = true; } else { const k = 1 - exp(-dt * 2.2); for (let i = 0; i < 7; i++) m[i] += (c[i] - m[i]) * k; } const e = this.cam, b = sin(this.t * .5) * .05; S.cam.eye = [e[0] + b, e[1], e[2] + b * .5]; S.cam.at = [e[3], e[4], e[5]]; S.cam.fov = e[6] * max(1, 1.55 / (R.W / R.H));
    this.sleepK = (this.sleepK || 0) + ((this.sleep ? 1 : 0) - (this.sleepK || 0)) * (1 - exp(-dt * 1.2)); this.white = max(0, this.white - dt * .7); S.render(dt, { fade: (o.fade ?? 1) * sat(this.t * 2.5) * (1 - this.sleepK), flash: this.white, E: o.E });
  }
  // text over the picture. I.go: next line, I.skip: how long the skip button has been held (0..1)
  text(dt, keys, skip) {
    const ui = this.ui, g = ui.g, W = ui.W, l = this.line; ui.rect(0, 0, W, 46, '#07080f'); ui.rect(0, 674, W, 46, '#07080f'); if (!l) return; this.lt += dt; const n = l[1].length, ch = floor(this.lt * CPS), v = VOICE[l[0]], b = floor(this.lt * 12); if (ch < n && b !== this.bl) { this.bl = b; if (l[1][ch] !== ' ') this.snd(v ? 'talk' + floor(Math.random() * 3) : 'type', v ? { base: 'talk0', rate: v[1] } : {}); }
    const w = min(980, W - 60), x = (W - w) / 2, sz = 23, h = 46 + ui.wrap(l[1], 0, 0, w - 90, sz, { measure: true, lh: 33 }), y = 668 - h;
    if (v) { ui.card(x, y, w, h, { k: 14 }); ui.rect(x + 28, y - 19, ui.width(v[0], 22, true) + 34, 34, v[2], 4); ui.text(v[0], x + 45, y + 6, 22, { big: true, c: C.cream }); ui.wrap(l[1], x + 40, y + 44, w - 90, sz, { chars: ch, lh: 33 }); } else { ui.card(x, y, w, h, { k: 14, c: C.ink }); ui.wrap(l[1], x + 40, y + 40, w - 90, sz, { chars: ch, lh: 33, c: C.cream }); }
    if (ch >= n && floor(ui.t * 2.4) % 2) { g.fillStyle = v ? C.red : C.gold; g.beginPath(); g.moveTo(x + w - 34, y + h - 24); g.lineTo(x + w - 18, y + h - 24); g.lineTo(x + w - 26, y + h - 13); g.fill(); }
    if (this.q.note) { const k = sat(this.t * 2); g.save(); g.translate(W * .70, 210); g.rotate(.06); ui.card(-170, -80 - (1 - k) * 300, 340, 150, { rule: 28, top: 44, c: '#fbf6e4' }); ui.text(this.q.note, 0, 10 - (1 - k) * 300, 34, { a: 1, c: '#2a3b8f' }); g.restore(); }
    ui.text(keys, 24, 703, 14, { c: '#8d90a8' }); if (skip > 0) ui.rect(24, 710, 200 * skip, 4, C.gold, 2);
  }
}
void mulT; void cos;
