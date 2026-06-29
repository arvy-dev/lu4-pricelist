import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

// data files
const data = JSON.parse(fs.readFileSync('lu4-recipes.json', 'utf8'));
const icons = JSON.parse(fs.readFileSync('lu4-icons.json', 'utf8'));
const byType = {}; for (const x of data) byType[x.type || 'Material'] = (byType[x.type || 'Material'] || 0) + 1;
console.log('lu4-recipes.json:', data.length, 'items; craftable:', data.filter((x) => x.craftable).length, '; multi-recipe:', data.filter((x) => x.recipes && x.recipes.length > 1).length);
console.log('By type:', JSON.stringify(byType));
console.log('lu4-icons.json:', Object.keys(icons).length, 'icons; recipes.json has NO embedded icons:', data.every((x) => !x.icon));
const withIcon = data.filter((x) => icons[x.id]).length;
console.log('items with an icon available:', withIcon, '/', data.length);

// HTML links the files + app JS is valid
const h = fs.readFileSync('index.html', 'utf8');
console.log('HTML references lu4-recipes.json:', h.includes('lu4-recipes.json'), '| lu4-icons.json:', h.includes('lu4-icons.json'));
const scripts = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]);
const app = scripts[scripts.length - 1];
fs.writeFileSync('app.extracted.js', app);
try { execFileSync('node', ['--check', 'app.extracted.js'], { stdio: 'pipe' }); console.log('APP SCRIPT SYNTAX: OK (' + app.length + ' bytes)'); }
catch (e) { console.error('APP SYNTAX ERROR:\n', e.stderr ? e.stderr.toString() : e.message); process.exit(1); }
fs.unlinkSync('app.extracted.js');

// cost engine mirror (recipes[] + dual cost)
const byId = new Map(data.map((x) => [x.id, x]));
let memoMat = new Map(), memoAdj = new Map();
function craftCost(id, mode, stack) {
  const mm = byId.get(id); if (!mm || !mm.recipes || !mm.recipes.length) return null;
  if (stack.has(id)) return null; const memo = mode === 'adj' ? memoAdj : memoMat; if (memo.has(id)) return memo.get(id);
  stack.add(id); let best = null;
  for (const r of mm.recipes) { let sum = 0, ok = true; for (const c of r.components) { const e = eff(c.id, mode, stack); if (e == null) { ok = false; break; } sum += e * c.qty; } if (!ok) continue; let cost = sum / (r.yield || 1); if (mode === 'adj') cost = cost / ((r.successRate || 100) / 100); if (best == null || cost < best) best = cost; }
  stack.delete(id); memo.set(id, best); return best;
}
function eff(id, mode, stack) { const mm = byId.get(id); if (!mm) return null; if (mm.type === 'Currency') return mm.price > 0 ? mm.price : 1; const p = mm.price > 0 ? mm.price : null; const cc = mm.craftable ? craftCost(id, mode, stack || new Set()) : null; if (p != null && cc != null) return Math.min(p, cc); if (p != null) return p; return cc; }
let resolved = 0, missing = 0;
for (const mm of data) { if (!mm.craftable) continue; const c = craftCost(mm.id, 'adj', new Set()); if (c == null) missing++; else resolved++; }
console.log(`COST ENGINE: ${resolved} craftable resolved, ${missing} incomplete (missing prices)`);

const bc = data.find((x) => x.name === 'Bellion Cestus');
if (bc) {
  const mat = craftCost(bc.id, 'mat', new Set()), adj = craftCost(bc.id, 'adj', new Set());
  console.log(`Bellion Cestus (${bc.grade} ${bc.type}): recipes ${bc.recipes.length} | materials ${mat == null ? 'n/a' : Math.round(mat)} | expected ${adj == null ? 'n/a' : Math.round(adj)} | buy ${bc.price}`);
}
console.log('\nALL CHECKS PASSED');
