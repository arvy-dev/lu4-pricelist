// Add extra general materials by id that aren't reachable via Etc recipes
// (raw mats that only feed out-of-scope recipes, e.g. Gemstones D-S).
// Usage: node extend.mjs   |   node extend.mjs 2130 2131

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36';
const BASE = 'https://masterwork.wiki';
const EXTRA = [2130, 2131, 2132, 2133, 2134]; // Gemstone D/C/B/A/S
const ids = process.argv.slice(2).map(Number).filter(Boolean);
const targetIds = ids.length ? ids : EXTRA;

function curlText(url) { return execFileSync('curl', ['-s', '-A', UA, '-c', 'cj.txt', '-b', 'cj.txt', '-L', url, '--max-time', '60'], { maxBuffer: 1 << 28, encoding: 'utf8' }); }
function curlBuf(url) { return execFileSync('curl', ['-s', '-A', UA, '-c', 'cj.txt', '-b', 'cj.txt', '-L', url, '--max-time', '60', '--output', '-'], { maxBuffer: 1 << 28 }); }
function metaId(h) { const m = h.match(/data-meta-route"\s+content="wiki:item\/index\/lu4\/(\d+)"/i); return m ? Number(m[1]) : null; }
function getItem(id) { for (let t = 0; t < 5; t++) { const h = curlText(`${BASE}/lu4/item/${id}-x`); if (metaId(h) === id) return h; } return null; }
function dec(s) { return (s || '').replace(/&amp;#0?39;|&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim(); }
function parseItem(html) {
  const ti = html.search(/class="item_title"/i); const tb = ti >= 0 ? html.slice(ti, ti + 600) : '';
  let name = dec((tb.match(/item-name__content">\s*([^<]+?)\s*<span class="item-grade"/i) || [])[1]) || dec((html.match(/<title>Lu4 Wiki: Item ([^<]+)<\/title>/i) || [])[1]);
  let grade = (name.match(/\(([DCBAS])-Grade\)/) || name.match(/\b([DCBAS])\b\s*$/) || [])[1] || dec((tb.match(/<span class="item-grade">\s*([^<]+?)\s*<\/span>/i) || [])[1]) || 'NG';
  let icon = null;
  if (name) { const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "(?:'|&amp;#0?39;|&#0?39;)"); const ex = html.match(new RegExp('<img src="(/i64/[^"]+\\.png)" alt="' + esc + '"', 'i')); if (ex) icon = ex[1]; }
  if (!icon) { const im = html.match(/<img src="(\/i64\/[^"]+\.png)" alt="/i); if (im) icon = im[1]; }
  let npcSell = null; const ns = html.match(/NPC Sell Price[\s\S]{0,160}?([\d][\d,\s ]*)Adena/i); if (ns) { const n = Number(ns[1].replace(/[^\d]/g, '')); if (n > 0) npcSell = n; }
  return { name, grade, icon, npcSell };
}
function inferCategory(icon, name) {
  const n = (name || '').toLowerCase(), f = (icon || '').toLowerCase();
  const has = (...ks) => ks.some((k) => n.includes(k) || f.includes(k));
  if (has('gemstone')) return 'Gemstone';
  if (has('crystal')) return 'Crystal';
  if (has('ore', 'nugget')) return 'Ore';
  return 'Misc';
}

const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));
const icons = fs.existsSync('icons.json') ? JSON.parse(fs.readFileSync('icons.json', 'utf8')) : {};
const have = new Set(data.map((x) => x.id));
let added = 0;
for (const id of targetIds) {
  if (have.has(id)) { console.error(`skip ${id} (present)`); continue; }
  const html = getItem(id); if (!html) { console.error(`FAIL ${id}`); continue; }
  const it = parseItem(html); if (!it.name) { console.error(`FAIL ${id} no name`); continue; }
  if (it.icon && !icons[it.icon]) { try { const b = curlBuf(BASE + it.icon); if (b && b.length > 100) icons[it.icon] = 'data:image/png;base64,' + Buffer.from(b).toString('base64'); } catch (e) {} }
  data.push({ id, name: it.name, grade: it.grade, category: inferCategory(it.icon, it.name), icon: (it.icon && icons[it.icon]) || '', price: it.npcSell || 0, craftable: false, yield: 1, recipe: [], npcSell: it.npcSell || null });
  have.add(id); added++; console.error(`added ${id}: ${it.name} (${it.grade})`);
}
data.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync('data.json', JSON.stringify(data));
fs.writeFileSync('icons.json', JSON.stringify(icons));
console.error(`\nDONE. added ${added}, total ${data.length}.`);
