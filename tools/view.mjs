// Pictures of models: node tools/view.mjs out.jpg '<json list>' '<json cam>' [w h]
import { open } from './shot.mjs'; import { execSync } from 'node:child_process';
const [out, list, cam, w = 1280, h = 720, E = '{}'] = process.argv.slice(2); execSync('node tools/build.mjs -q', { env: { ...process.env, ENTRY: 'tools/viewer.js', OUT: 'viewer.html' }, stdio: 'inherit' });
const g = await open({ page: 'viewer.html', w: +w, h: +h }); try { await g.eval(`V.show(${list},${cam},{E:${E}})`); await g.shot(out); } catch (e) { console.log(e.message); } const L = [...new Set(g.logs.filter(l => !/ReadPixels/.test(l)))]; if (L.length) console.log(L.join('\n').slice(0, 2500)); g.close(); setTimeout(() => process.exit(0), 300);
