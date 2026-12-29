// Turns a fighter from the simulation (or an actor in a story scene) into 16 bones on the graphics card.
import { RIGS, solve, regrip, skin, tail, bind, weights, PN, xp } from './rig.js';
import { sample, gait, guard, stand, mirror, ovh, wdir, wguard, REST } from './anim.js';
import { trs, mulT, sin, cos, exp, lerp, wrapA, max, min, PI, sat } from '../core/math.js';
// which part of a model swings loose: distance test in model space, 0 fixed .. 1 fully loose
const TAILS = {
  maren: p => p[0] < -.24 && p[2] < 3.06 && p[2] > 2.0 && Math.abs(p[1]) < .16 ? sat((-.24 - p[0]) * 9) * sat((3.05 - p[2]) * 5) : 0, pim: p => coat(p, 1.15, .62), saltwife: p => coat(p, 2.0, .70), celadon: p => p[0] < -.26 && p[2] < 2.95 && p[2] > 1.2 ? sat((-.26 - p[0]) * 8) * sat((2.95 - p[2]) * 2) : 0,
};
const coat = (p, top, bot) => p[2] < top && p[2] > bot && p[0] < .05 ? sat((top - p[2]) / (top - bot)) * sat((.05 - p[0]) * 5) * .85 : 0;
export const skinOf = name => { const k = name.slice(2); if (!name.startsWith('c_') || !RIGS[k]) return null; return m => weights(RIGS[k], m.pos, m.n, m.b0 || m.bb.slice(0, 3), [m.bb[3] - m.bb[0], m.bb[4] - m.bb[1], m.bb[5] - m.bb[2]], TAILS[k]); };
const tmp = new Float64Array(PN), tmp2 = new Float64Array(PN);
export class Actor {
  constructor(kind) { this.kind = kind; this.g = RIGS[kind]; bind(this.g); this.pose = Float64Array.from(guard); this.now = new Float32Array(192); this.old = new Float32Array(192); this.F = []; this.st = {}; this.yaw = null; this.fresh = true; this.ph = Math.random(); this.t = Math.random() * 9; this.mk = 0; }
  // s: { x, y, z, yaw, move, t (0..1), walk: speed, run, size, fast, still (idle pose name), tilt, breathe }
  update(s, dt) {
    const g = this.g, size = s.size || 1; this.t += dt; if (this.yaw === null || s.snap) this.yaw = s.yaw; else { const d = wrapA(s.yaw - this.yaw); this.yaw += d * (1 - exp(-dt * (s.turn || 16))); } this.old.set(this.now);
    const base = s.still ? sample(s.still, s.t || 0, tmp2) : s.weapon ? wguard(s.weapon) : guard; if (s.walk) { this.ph += s.walk * dt / ((g.th + g.sn) * size * lerp(1.35, 2.7, s.run || 0)); gait(this.ph, s.run || 0, s.carry ? ovh : s.still ? stand : base, tmp, !s.carry); } else if (s.move) { sample(s.move, s.t, tmp); } else { tmp.set(s.carry ? ovh : base); const w = sin(this.t * (s.tired ? 5 : 2.6)), q = s.still ? .4 : 1; tmp[2] += w * .010 * q - .006; tmp[7] += w * .022; tmp[14] += w * .016 * q; tmp[17] += w * .020 * q; tmp[9] += sin(this.t * .7) * .06; if (!s.still && !s.carry) { tmp[0] += sin(this.t * 1.3) * .012; } }
    if (s.talk) { tmp[10] += sin(this.t * 7.1) * .06 + sin(this.t * 11.3) * .04; tmp[9] += sin(this.t * 2.3) * .10; tmp[17] += (.5 + .5 * sin(this.t * 3.1)) * .22 * s.talk; tmp[15] += (.5 + .5 * sin(this.t * 2.7 + 1)) * .16 * s.talk; }
    if (s.look) { tmp[9] += s.look[0]; tmp[10] += s.look[1]; } const src = s.mirror ? mirror(tmp) : tmp, k = this.fresh || s.snap ? 1 : 1 - exp(-dt * (s.fast || 26)); for (let i = 0; i < PN; i++) this.pose[i] += (src[i] - this.pose[i]) * k; if (s.spin) this.pose[3] = src[3];
    if (s.breathe !== undefined) this.pose[7] += s.breathe; const j = s.shake ? sin(this.t * 90) * s.shake : 0, M = mulT(trs(s.x + j, s.y, s.z || 0, this.yaw, 0, 0, size), s.tilt ? trs(0, 0, g.hip, s.tilt[0], s.tilt[1], s.tilt[2]) : ID); if (s.tilt) { const q = mulT(M, trs(0, 0, -g.hip)); for (let i = 0; i < 12; i++) M[i] = q[i]; }
    solve(g, this.pose, M, this.F); if (s.weapon) { // the weapon points where the move says, and the other hand follows along the shaft
      const W = REST[s.weapon], q = wdir(s.move, s.t, s.weapon, s.walk, s.run), kk = this.fresh || s.snap ? 1 : 1 - exp(-dt * (q.k || 14)); this.wy = this.wy === undefined ? q.y : lerp(this.wy, q.y, kk); this.wp = this.wp === undefined ? q.p : lerp(this.wp, q.p, kk); const yy = this.wy + (q.rel ? this.pose[3] + this.pose[6] : 0), c = cos(this.wp), D = trs(0, 0, 0, this.yaw + yy, -this.wp, q.roll || 0, size); void c; const h = xp(this.F[8], [.02, 0, -.13 * (g.hand || 1)]); if (q.fw) { h[0] += D[0] * q.fw; h[4 - 3] += D[4] * q.fw; h[2] += D[8] * q.fw; } D[3] = h[0]; D[7] = h[1]; D[11] = h[2]; this.D = D; const two = W.two && !q.one ? 1 : 0; this.gk = lerp(this.gk ?? two, two, min(1, dt * 14)); if (this.gk > .02 && W.two) regrip(g, this.F, xp(D, [W.two / 1, 0, 0]), this.gk); } else this.D = null; this.st.w = s.wind; tail(g, this.F, this.st, max(dt, 1e-3), s.grav ?? 1); skin(g, this.F, this.now, 0); if (this.fresh || s.snap) this.old.set(this.now); this.fresh = false; this.M = M; this.size = size;
  }
  draw(R, o) { R.body('c_' + this.kind, this.now, this.old, o); }
  hand(side) { return this.F[side > 0 ? 5 : 8]; } // frame of the left (1) or right (-1) wrist; local -z is out of the arm, +x is where a grip points
  head() { return this.F[2]; } at(b, p) { return xp(this.F[b], p); }
}
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; void cos; void min; void PI;
