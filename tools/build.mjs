// Bundles src/ and the packed models into one self-contained index.html. No third-party code involved.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack } from './pack.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export function bundle(entry) {
  const mods = new Map(), order = []; const id = p => 'm_' + p.replace(/[^a-z0-9]/gi, '_');
  const load = p => {
    if (mods.has(p)) return; mods.set(p, null); let s = readFileSync(join(ROOT, p), 'utf8').replace(/\r/g, ''); const names = []; while (/^(import\s[^\n]*?';)[ \t]*(?=\S)/m.test(s)) s = s.replace(/^(import\s[^\n]*?';)[ \t]*(?=\S)/m, '$1\n');
    s = s.replace(/^import\s+(?:\{([^}]*)\}|\*\s+as\s+(\w+))\s+from\s+'([^']+)';?[ \t]*$/gm, (_, list, star, from) => { const q = posix.normalize(posix.join(posix.dirname(p), from)); load(q); return star ? `const ${star}=${id(q)};` : `const {${list.replace(/(\w+)\s+as\s+(\w+)/g, '$1:$2').replace(/\n/g, ' ')}}=${id(q)};`; });
    s = s.replace(/;[ \t]+export (?=const|function|class|let|\{)/g, ';\nexport '); s = s.replace(/^export\s+\{([^}]*)\}\s*(?:from\s+'([^']+)')?;?[ \t]*$/gm, (_, l, from) => { if (from) throw new Error('re-export not supported: ' + p); l.split(',').map(t => t.trim()).filter(Boolean).forEach(t => names.push(t)); return ''; });
    s = s.replace(/^export\s+(async\s+function|function\*?|class)\s+(\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; });
    s = s.replace(/^export\s+(const|let)\s+\{([^}]*)\}/gm, (_, k, l) => { l.split(',').map(t => t.trim().split(':').pop().trim()).filter(Boolean).forEach(t => names.push(t)); return `${k} {${l}}`; });
    s = s.replace(/^export\s+(const|let)\s+(\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; });
    if (/(^|;)\s*export\s/m.test(s)) throw new Error('unhandled export in ' + p); mods.set(p, `const ${id(p)}=(()=>{\n${s}\nreturn {${[...new Set(names)].map(n => `get ${n}(){return ${n}}`).join(',')}};})();`); order.push(p);
  };
  load(entry); return order.map(p => `// ---- ${p}\n${mods.get(p)}`).join('\n');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === (await import('node:path')).resolve(process.argv[1])) {
  const quiet = process.argv.includes('-q'), { z } = await pack(quiet), js = bundle(process.env.ENTRY || 'src/main.js'), html = readFileSync(join(ROOT, 'src/index.html'), 'utf8');
  const fonts = [['Slab', 400, 'slab'], ['Card', 700, 'card'], ['Logo', 900, 'logo']].map(([n, w, f]) => { const d = join(ROOT, 'assets/fonts', f + '.woff2'); return `@font-face{font-family:${n};font-weight:400 900;src:url(data:font/woff2;base64,${readFileSync(d).toString('base64')}) format('woff2')}`; }).join('\n');
  const snd = join(ROOT, 'assets/sfx'), sounds = JSON.stringify(Object.fromEntries(readdirSync(snd).sort().map(f => [f.replace('.mp3', ''), readFileSync(join(snd, f)).toString('base64')])));
  const out = html.replace('/*FONTS*/', () => fonts).replace('/*GAME*/', () => js.replace(/<\/script/g, '<\\/script')).replace('/*SOUNDS*/', () => sounds).replace('/*ASSETS*/', () => z.toString('base64')); writeFileSync(join(ROOT, process.env.OUT || 'index.html'), out); if (!quiet) console.log(`index.html ${(out.length / 1e6).toFixed(2)} MB`);
}
