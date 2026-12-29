// Test entry: looks at any point of any stage with a pretend player in charge.
import { Renderer } from '../src/gfx/renderer.js'; import { inflate, unpack } from '../src/gfx/assets.js'; import { skinOf } from '../src/view/actor.js'; import { Scene } from '../src/view/scene.js'; import { World } from '../src/sim/world.js'; import { STAGES, DEW } from '../src/sim/stages.js'; import { bot } from '../src/sim/bot.js';
const V = window.V = {};
(async () => { try {
  const R = V.R = new Renderer({ quality: 'high' }); R.skins = n => skinOf(n); await R.init(unpack(await inflate(document.getElementById('assets').textContent)), async () => { }); R.resize(innerWidth, innerHeight); const S = V.S = new Scene(R);
  // run the bot until the camera reaches x (and after more seconds), then draw a few frames
  V.go = (i, x, o = {}) => { const st = STAGES[i] || DEW; if (S.id !== st.id) S.load(st.id); const W = V.W = new World(st, { level: 'easy', seed: o.seed || 5, heroes: o.two ? [{ kind: 'maren' }, { kind: 'ysra' }] : [{ kind: o.h || 'maren' }] }), B = [bot(.8, 3), bot(.8, 8)]; let n = 0; const until = o.until ? new Function('W', 'return ' + o.until) : () => W.cam >= x; while (!until(W) && n++ < 60 * 600) { W.step([B[0](W, W.pl[0]), B[1](W, W.pl[1])]); if (W.over) { W.cont = 9; W.credit(0); if (o.two) W.credit(1); } } let m = Math.round((o.more || 0) * 60); while (m-- > 0) W.step([B[0](W, W.pl[0]), B[1](W, W.pl[1])]); V.B = B; S.fx.clear(); S.A.clear(); S.cam.cut = true; V.run(o.pre ?? 70, true); V.run(o.n || 10); return [W.cam, n / 60]; };
  V.force = (kind, f) => { const W = V.W; for (const e of W.foes()) e.hp = 0, e.dead = true, e.gone = 9; void kind; f(W); };
  V.run = (n, mute) => { const W = V.W; for (let i = 0; i < n; i++) { for (const e of W.step([V.B[0](W, W.pl[0]), V.B[1](W, W.pl[1])])) S.on(e, W); if (mute && i < n - 1) { R.mute = true; } S.draw(W, 1 / 60); R.mute = false; } };
  window.__ready = true; } catch (e) { window.__err = String(e.stack || e); } })();
