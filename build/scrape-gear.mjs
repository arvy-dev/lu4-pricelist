// v2 scrape: craftable B/A weapons, armor, accessories ("jewels") + the full
// transitive closure of parts/materials they consume. Captures multiple recipes
// per item (e.g. 60% vs 100%) and each recipe's success rate. Merges into
// data.json, PRESERVING any prices already set there.
// Resumable via gear-rec.json / gear-item.json. Run, then: node build.mjs

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36';
const BASE = 'https://masterwork.wiki';
const SLEEP = 90;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function curlText(url) { return execFileSync('curl', ['-s', '-A', UA, '-c', 'cj.txt', '-b', 'cj.txt', '-L', url, '--max-time', '60'], { maxBuffer: 1 << 28, encoding: 'utf8' }); }
function curlBuf(url) { return execFileSync('curl', ['-s', '-A', UA, '-c', 'cj.txt', '-b', 'cj.txt', '-L', url, '--max-time', '60', '--output', '-'], { maxBuffer: 1 << 28 }); }
function metaId(h) { const m = h.match(/data-meta-route"\s+content="wiki:item\/index\/lu4\/(\d+)"/i); return m ? Number(m[1]) : null; }
function dec(s) { return (s || '').replace(/&amp;#0?39;|&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim(); }

const htmlCache = new Map();
async function getHtml(id) {
  if (htmlCache.has(id)) return htmlCache.get(id);
  let html = null;
  for (let t = 0; t < 5; t++) { const h = curlText(`${BASE}/lu4/item/${id}-x`); await sleep(SLEEP); if (metaId(h) === id) { html = h; break; } await sleep(250 * (t + 1)); }
  htmlCache.set(id, html); return html;
}

function parseItemPage(html) {
  const ti = html.search(/class="item_title"/i); const tb = ti >= 0 ? html.slice(ti, ti + 600) : '';
  let name = dec((tb.match(/item-name__content">\s*([^<]+?)\s*<span class="item-grade"/i) || [])[1]) || dec((html.match(/<title>Lu4 Wiki: Item ([^<]+)<\/title>/i) || [])[1]);
  let grade = dec((tb.match(/<span class="item-grade">\s*([^<]+?)\s*<\/span>/i) || [])[1]) || 'NG';
  const typeLabel = dec((tb.match(/<span class="item-name__type">\s*([^<]+?)\s*<\/span>/i) || [])[1]) || '';
  let icon = null;
  if (name) { const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "(?:'|&amp;#0?39;|&#0?39;)"); const ex = html.match(new RegExp('<img src="(/i64/[^"]+\\.png)" alt="' + esc + '"', 'i')); if (ex) icon = ex[1]; }
  if (!icon) { const im = html.match(/<img src="(\/i64\/[^"]+\.png)" alt="/i); if (im) icon = im[1]; }
  let npcSell = null; const ns = html.match(/NPC Sell Price[\s\S]{0,160}?([\d][\d,\s ]*)Adena/i); if (ns) { const n = Number(ns[1].replace(/[^\d]/g, '')); if (n > 0) npcSell = n; }
  const gn = (name.match(/\(([DCBAS])-Grade\)/) || [])[1]; if (gn) grade = gn;
  const recipeIds = [...html.matchAll(/\/lu4\/item\/(\d+)-(recipe-[a-z0-9-]+)"/gi)].map((m) => Number(m[1])).filter((v, i, a) => a.indexOf(v) === i);
  return { name, grade, typeLabel, icon, npcSell, recipeIds };
}
function parseRecipePage(html) {
  const resIdx = html.search(/class="recipe_result"/i);
  let mats = resIdx >= 0 ? html.slice(0, resIdx) : html;
  const resBlock = resIdx >= 0 ? html.slice(resIdx, resIdx + 1600) : '';
  const root = mats.search(/<div class="accordion" id="acc-/i); if (root >= 0) mats = mats.slice(root);
  const tok = /<div\b([^>]*)>|<\/div>|\/lu4\/item\/(\d+)-([a-z0-9-]+)"|class="material-amount"\s+data-initial-amount="(\d+)"/gi;
  const st = []; let last = null, t; const comps = [];
  while ((t = tok.exec(mats)) !== null) {
    if (t[0] === '</div>') { st.pop(); continue; }
    if (t[1] !== undefined) { st.push(/accordion-collapse/i.test(t[1])); continue; }
    const inside = st.some(Boolean);
    if (t[2] !== undefined) { if (!t[3].startsWith('recipe-')) last = { id: Number(t[2]), slug: t[3] }; continue; }
    if (t[4] !== undefined) { if (!inside && last) { comps.push({ id: last.id, qty: Number(t[4]) }); last = null; } }
  }
  let result = null; const rr = /\/lu4\/item\/(\d+)-([a-z0-9-]+)"/gi; let r;
  while ((r = rr.exec(resBlock)) !== null) { if (!r[2].startsWith('recipe-')) { result = { id: Number(r[1]), slug: r[2] }; break; } }
  const yieldM = resBlock.match(/class="material-amount"\s+data-initial-amount="(\d+)"/i);
  const srM = resBlock.match(/Success Rate<\/div>\s*<span[^>]*>\s*([0-9]+)%/i);
  return { result, components: comps, yield: yieldM ? Number(yieldM[1]) : 1, successRate: srM ? Number(srM[1]) : 100 };
}

async function enumerateSeedRecipes() {
  const ids = new Set();
  for (const rt of [0, 1, 2]) for (const g of [3, 4]) {
    for (let page = 1; page <= 120; page++) {
      const url = `${BASE}/lu4/search/result?Search%5Bsearch_type%5D=3&Search%5Brecipe_type%5D=${rt}&Search%5Bitem_crystal_type%5D=${g}&page=${page}`;
      const html = curlText(url); await sleep(SLEEP);
      const links = [...html.matchAll(/href="\/lu4\/item\/(\d+)-recipe-[a-z0-9-]+"/gi)].map((m) => Number(m[1]));
      const before = ids.size; links.forEach((id) => ids.add(id));
      if (links.length === 0 || ids.size === before) break;
    }
    process.stderr.write(`enum rt=${rt} grade=${g}: total ${ids.size}\n`);
  }
  return [...ids];
}

const recCache = fs.existsSync('gear-rec.json') ? new Map(Object.entries(JSON.parse(fs.readFileSync('gear-rec.json', 'utf8'))).map(([k, v]) => [Number(k), v])) : new Map();
const itemCache = fs.existsSync('gear-item.json') ? new Map(Object.entries(JSON.parse(fs.readFileSync('gear-item.json', 'utf8'))).map(([k, v]) => [Number(k), v])) : new Map();
let fetches = 0;
function persist() { fs.writeFileSync('gear-rec.json', JSON.stringify(Object.fromEntries(recCache))); fs.writeFileSync('gear-item.json', JSON.stringify(Object.fromEntries(itemCache))); }
async function getRecipe(id) { if (recCache.has(id)) return recCache.get(id); const h = await getHtml(id); fetches++; const v = h ? parseRecipePage(h) : null; recCache.set(id, v); if (fetches % 40 === 0) { persist(); process.stderr.write(`  …${fetches} fetches, ${recCache.size} rec, ${itemCache.size} items\n`); } return v; }
async function getItemInfo(id) { if (itemCache.has(id)) return itemCache.get(id); const h = await getHtml(id); fetches++; const v = h ? parseItemPage(h) : null; itemCache.set(id, v); if (fetches % 40 === 0) { persist(); process.stderr.write(`  …${fetches} fetches, ${recCache.size} rec, ${itemCache.size} items\n`); } return v; }

function classifyType(typeLabel) {
  const t = (typeLabel || '').toLowerCase();
  if (t.startsWith('weapon')) return 'Weapon';
  if (t.startsWith('armor')) return 'Armor';
  if (t.startsWith('accessory')) return 'Jewel';
  return 'Material';
}

async function main() {
  const TEST = !!process.env.GEAR_TEST;
  let seedRecipeIds;
  if (TEST) { seedRecipeIds = [4198, 5006]; process.stderr.write('TEST MODE: Bellion Cestus only\n'); }
  else { process.stderr.write('Enumerating B/A weapon/armor/accessory recipes…\n'); seedRecipeIds = await enumerateSeedRecipes(); }
  process.stderr.write(`Seed recipes: ${seedRecipeIds.length}\n`);

  const recipesByResult = new Map();
  for (const rid of seedRecipeIds) {
    const pr = await getRecipe(rid);
    if (!pr || !pr.result || !pr.components.length) continue;
    const arr = recipesByResult.get(pr.result.id) || [];
    arr.push({ recipeId: rid, successRate: pr.successRate, yield: pr.yield, components: pr.components });
    recipesByResult.set(pr.result.id, arr);
  }
  persist();
  process.stderr.write(`Seed result candidates: ${recipesByResult.size}\n`);

  const GEAR_GRADES = new Set(['B', 'A']);
  const gearIds = [];
  for (const resId of [...recipesByResult.keys()]) {
    const info = await getItemInfo(resId);
    if (info && GEAR_GRADES.has(info.grade)) gearIds.push(resId);
    else recipesByResult.delete(resId);
  }
  persist();
  process.stderr.write(`B/A gear kept: ${gearIds.length}\n`);

  const universe = new Set(gearIds);
  const queue = [];
  for (const gid of gearIds) for (const r of recipesByResult.get(gid)) for (const c of r.components) if (!universe.has(c.id)) { universe.add(c.id); queue.push(c.id); }
  while (queue.length) {
    const id = queue.shift();
    if (id === 57) continue;
    const info = await getItemInfo(id);
    if (!info) continue;
    for (const recId of info.recipeIds) {
      const pr = await getRecipe(recId);
      if (!pr || !pr.result || !pr.components.length) continue;
      const arr = recipesByResult.get(pr.result.id) || [];
      if (!arr.some((x) => x.recipeId === recId)) { arr.push({ recipeId: recId, successRate: pr.successRate, yield: pr.yield, components: pr.components }); recipesByResult.set(pr.result.id, arr); }
      for (const c of pr.components) if (!universe.has(c.id)) { universe.add(c.id); queue.push(c.id); }
    }
  }
  persist();
  process.stderr.write(`Universe (closure): ${universe.size} items\n`);

  const existing = JSON.parse(fs.readFileSync('data.json', 'utf8'));
  const exById = new Map(existing.map((m) => [m.id, m]));
  const icons = fs.existsSync('icons.json') ? JSON.parse(fs.readFileSync('icons.json', 'utf8')) : {};
  const out = []; const need = new Set();
  for (const id of universe) {
    const info = itemCache.get(id);
    if (!info || !info.name) continue;
    const ex = exById.get(id);
    const recs = (recipesByResult.get(id) || []).map((r) => ({ name: 'r' + r.recipeId, successRate: r.successRate, yield: r.yield, components: r.components.map((c) => ({ id: c.id, qty: c.qty })) }));
    const craftable = recs.length > 0;
    let icon = info.icon && icons[info.icon] ? icons[info.icon] : (ex ? ex.icon : '');
    if (info.icon && !icons[info.icon] && (!ex || !ex.icon)) need.add(info.icon);
    out.push({ id, name: info.name, grade: info.grade || 'NG', category: ex ? ex.category : classifyType(info.typeLabel), type: classifyType(info.typeLabel), icon, price: ex ? ex.price : (info.npcSell || 0), craftable, recipes: recs, npcSell: info.npcSell || (ex ? ex.npcSell : null), _iconFile: info.icon || null });
  }
  for (const m of existing) {
    if (universe.has(m.id)) continue;
    const recs = m.recipes || (m.craftable ? [{ name: 'base', successRate: 100, yield: m.yield || 1, components: m.recipe || [] }] : []);
    out.push({ id: m.id, name: m.name, grade: m.grade, category: m.category, type: m.type || 'Material', icon: m.icon, price: m.price, craftable: !!recs.length, recipes: recs, npcSell: m.npcSell, _iconFile: null });
  }
  out.push({ id: 57, name: 'Adena', grade: 'NG', category: 'Currency', type: 'Currency', icon: '', price: 1, craftable: false, recipes: [], npcSell: 1, _iconFile: null });

  process.stderr.write(`Downloading ${need.size} new icons…\n`);
  for (const f of need) { try { const b = curlBuf(BASE + f); if (b && b.length > 100) icons[f] = 'data:image/png;base64,' + Buffer.from(b).toString('base64'); } catch (e) {} await sleep(60); }
  for (const m of out) { if (!m.icon && m._iconFile && icons[m._iconFile]) m.icon = icons[m._iconFile]; delete m._iconFile; }
  fs.writeFileSync('icons.json', JSON.stringify(icons));
  out.sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync('data.json', JSON.stringify(out));
  persist();
  const byType = {}; for (const m of out) byType[m.type] = (byType[m.type] || 0) + 1;
  process.stderr.write(`\nDONE. total=${out.length} craftable=${out.filter((m) => m.craftable).length} multi-recipe=${out.filter((m) => m.recipes && m.recipes.length > 1).length}\n`);
  process.stderr.write('By type: ' + JSON.stringify(byType) + '\n');
}
main().catch((e) => { console.error(e); persist(); process.exit(1); });
