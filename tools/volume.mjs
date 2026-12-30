// Works the two volume lines in Settings with a real mouse and real keys, and checks both the number and the loudness: node tools/volume.mjs
import { open } from './shot.mjs';
const g = await open({ query: 'test=1&q=low&sound=1', w: 1280, h: 720 }); let bad = 0; const nap = ms => new Promise(r => setTimeout(r, ms));
const get = k => g.eval(`(()=>{const A=T.A;return [T.G.opt.${k},+A.${k === 'mus' ? 'mv' : 'sv'}.toFixed(4)]})()`), step = () => g.eval('T.step(1/60,true),T.step(1/60,true),1');
const click = async (k, f) => { const [x, y] = await g.eval(`(()=>{const b=T.ui.btn.find(b=>b.id==='${k}'),r=T.ui.c.getBoundingClientRect(),s=r.width/T.ui.W;return [r.left+(b.x+b.w*${f})*s,r.top+(b.y+b.h/2)*s]})()`), m = (type, o = {}) => g.send('Input.dispatchMouseEvent', { type, x, y, ...o }); await m('mouseMoved'); await step(); await m('mousePressed', { button: 'left', clickCount: 1 }); await step(); await m('mouseReleased', { button: 'left', clickCount: 1 }); await step(); await nap(30); };
const key = async c => { for (const type of ['keyDown', 'keyUp']) { await g.send('Input.dispatchKeyEvent', { type, code: c, key: c }); await step(); } };
const is = (n, a, b, want) => { const d = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], ok = d[0] === want && d[1] === want; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, a.join('/'), '->', b.join('/')); };
await g.eval(`T.G.opt.mus=5;T.G.opt.sfx=5;T.go('options',{from:'title'})`); for (let i = 0; i < 30; i++) await step();
for (const k of ['mus', 'sfx']) {
  const turn = async (n, f, want) => { const a = await get(k); await f(); is(k + ' ' + n, a, await get(k), want); };
  await turn('click left arrow', () => click(k, .46), -1); await turn('click right arrow', () => click(k, .94), 1); await turn('click just left of the number', () => click(k, .65), -1); await turn('click just right of it', () => click(k, .75), 1); await turn('key left', () => key('ArrowLeft'), -1); await turn('key right', () => key('ArrowRight'), 1);
  await g.eval(`T.G.opt.${k}=0`); await turn('left at Off stays', () => click(k, .46), 0); await g.eval(`T.G.opt.${k}=10`); await turn('right at 10 stays', () => click(k, .94), 0);
}
if (process.argv[2]) await g.shot(process.argv[2]); console.log(bad ? bad + ' problems' : 'all ok'); g.close(); process.exit(bad ? 1 : 0);
