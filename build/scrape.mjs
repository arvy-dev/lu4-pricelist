// One-time (repeatable) scraper for Lu4 general crafting materials.
// Source: masterwork.wiki (Lu4). Emits data.json (material array + base64 icons)
// and dropped.json (audit of excluded items). See lu4-price-tool-requirements.md §8.
//
// Robustness: uses canonical slugs captured from hrefs, validates every fetched
// page against its expected id (the site intermittently serves wrong pages under
// load), and rejects "recipe-" slugs as products/components.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36';
const JAR = './cj.txt';
const BASE = 'https://masterwork.wiki';
const SLEEP_MS = 120;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function curlText(url) {
  return execFileSync('curl', ['-s', '-A', UA, '-c', JAR, '-b', JAR, '-L', url, '--max-time', '60'],
    { maxBuffer: 1 << 28, encoding: 'utf8' });
}
function curlBuf(url) {
  return execFileSync('curl', ['-s', '-A', UA, '-c', JAR, '-b', JAR, '-L', url, '--max-time', '60', '--output', '-'],
    { maxBuffer: 1 << 28 });
}
function metaId(html) {
  const m = html.match(/data-meta-route"\s+content="wiki:item\/index\/lu4\/(\d+)"/i);
  return m ? Number(m[1]) : null;
}

const cache = new Map();
async function getItem(id, slug) {
  const key = `${id}-${slug}`;
  if (cache.has(key)) return cache.get(key);
  let html = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const h = curlText(`${BASE}/lu4/item/${id}-${slug}`);
    await sleep(SLEEP_MS);
    if (metaId(h) === id) { html = h; break; }
    await sleep(300 * attempt);
  }
  cache.set(key, html);
  return html;
}
async function getSearch(page) {
  const url = `${BASE}/lu4/search/result?Search%5Bsearch_type%5D=3&Search%5Brecipe_type%5D=3&page=${page}`;
  const h = curlText(url);
  await sleep(SLEEP_MS);
  return h;
}

async function enumerateRecipes() {
  const found = new Map();
  for (let page = 1; page <= 200; page++) {
    const html = await getSearch(page);
    const links = [...html.matchAll(/href="\/lu4\/item\/(\d+)-(recipe-[a-z0-9-]+)"/gi)];
    const before = found.size;
    for (const m of links) found.set(Number(m[1]), m[2]);
    process.stderr.write(`recipe page ${page}: total ${found.size}\n`);
    if (links.length === 0 || (found.size === before && page > 1)) break;
  }
  return found;
}

function parseRecipe(html) {
  const out = { components: [], result: null, yield: 1 };
  const resIdx = html.search(/class="recipe_result"/i);
  let matsHtml = resIdx >= 0 ? html.slice(0, resIdx) : html;
  const resHtml = resIdx >= 0 ? html.slice(resIdx, resIdx + 1500) : '';
  const rootIdx = matsHtml.search(/<div class="accordion" id="acc-/i);
  if (rootIdx >= 0) matsHtml = matsHtml.slice(rootIdx);
  const tokRe = /<div\b([^>]*)>|<\/div>|\/lu4\/item\/(\d+)-([a-z0-9-]+)"|class="material-amount"\s+data-initial-amount="(\d+)"/gi;
  const collapseStack = [];
  let lastLink = null, t;
  while ((t = tokRe.exec(matsHtml)) !== null) {
    if (t[0] === '</div>') { collapseStack.pop(); continue; }
    if (t[1] !== undefined) { collapseStack.push(/accordion-collapse/i.test(t[1])); continue; }
    const insideCollapse = collapseStack.some(Boolean);
    if (t[2] !== undefined) { if (!t[3].startsWith('recipe-')) lastLink = { id: Number(t[2]), slug: t[3] }; continue; }
    if (t[4] !== undefined) { if (!insideCollapse && lastLink) { out.components.push({ id: lastLink.id, slug: lastLink.slug, qty: Number(t[4]) }); lastLink = null; } }
  }
  const resRe = /\/lu4\/item\/(\d+)-([a-z0-9-]+)"/gi;
  let r;
  while ((r = resRe.exec(resHtml)) !== null) { if (r[2].startsWith('recipe-')) continue; out.result = { id: Number(r[1]), slug: r[2] }; break; }
  const ry = resHtml.match(/class="material-amount"\s+data-initial-amount="(\d+)"/i);
  if (ry) out.yield = Number(ry[1]);
  return out;
}

function decodeEntities(s) {
  return (s || '').replace(/&amp;#0?39;|&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
}
function parseItem(html) {
  const titleIdx = html.search(/class="item_title"/i);
  const titleBlock = titleIdx >= 0 ? html.slice(titleIdx, titleIdx + 600) : '';
  let name = decodeEntities((titleBlock.match(/item-name__content">\s*([^<]+?)\s*<span class="item-grade"/i) || [])[1]);
  if (!name) name = decodeEntities((html.match(/<title>Lu4 Wiki: Item ([^<]+)<\/title>/i) || [])[1]);
  const grade = decodeEntities((titleBlock.match(/<span class="item-grade">\s*([^<]+?)\s*<\/span>/i) || [])[1]) || 'NG';
  const type = decodeEntities((titleBlock.match(/<span class="item-name__type">\s*([^<]+?)\s*<\/span>/i) || [])[1]);
  let icon = null;
  if (name) {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "(?:'|&amp;#0?39;|&#0?39;)");
    const exact = html.match(new RegExp('<img src="(/i64/[^"]+\\.png)" alt="' + esc + '"', 'i'));
    if (exact) icon = exact[1];
  }
  if (!icon) { const im = html.match(/<img src="(\/i64\/[^"]+\.png)" alt="/i); if (im) icon = im[1]; }
  let npcSell = null;
  const ns = html.match(/NPC Sell Price[\s\S]{0,160}?([\d][\d,\s ]*)Adena/i) || html.match(/NPC Sell Price[\s\S]{0,160}?([\d][\d,\s ]*)/i);
  if (ns) { const n = Number(ns[1].replace(/[^\d]/g, '')); if (n > 0) npcSell = n; }
  return { name, grade, type, icon, npcSell };
}

function inferCategory(iconFile, name) {
  const f = (iconFile || '').toLowerCase();
  const n = (name || '').toLowerCase();
  const has = (...ks) => ks.some((k) => n.includes(k) || f.includes(k));
  if (has('mold')) return 'Mold';
  if (has(' frame', "smith's frame", 'artisan')) return 'Frame';
  if (has('ore') && !has('soul ore', 'spirit ore')) return 'Ore';
  if (has('soul ore', 'spirit ore', 'nugget')) return 'Ore';
  if (has('bone')) return 'Bone';
  if (has('varnish')) return 'Varnish';
  if (has('coal', 'charcoal', 'cokes')) return 'Fuel';
  if (has('gemstone')) return 'Gemstone';
  if (has('crystal') && !has('crystal_')) return 'Crystal';
  if (has('enria', 'asofe', 'thons', 'crucio', 'maestro', 'mysterious solvent', 'reagent')) return 'Reagent';
  if (has('alloy', 'steel', 'mithril', 'oriharukon', 'adamantine')) return 'Alloy';
  if (has('leather', 'suede', 'cloth', 'thread', 'fiber', 'fabric', 'cord', 'silk', 'braid', 'hemp', 'skin', 'stem')) return 'Leather/Cloth';
  if (has('stone', 'purity', 'rope of magic')) return 'Reagent';
  if (has('crystal')) return 'Crystal';
  return 'Misc';
}

const PART_WORDS = /\b(edge|blade|head|haft|hilt|pole|shaft|stock|barrel|grip|fragment|spike|spur|cestus|design|blueprint)\b/i;
const CONSUMABLE = /\b(arrows?|soulshots?|spiritshots?|shots?|potions?|elixir|antidote|bandage|dressing|fish oil|oil of|scrolls?|dye|seed|fishing|bait)\b|compressed package|package of/i;
function classify(name) {
  if (!name) return 'no-data';
  const n = name.toLowerCase();
  if (n.startsWith('recipe:') || n.startsWith('recipe ')) return 'recipe-item';
  if (/pouch|looted goods|booty/i.test(n)) return 'container';
  if (CONSUMABLE.test(n)) return 'consumable';
  if (PART_WORDS.test(n)) return 'item-specific-part';
  return 'keep';
}

async function gather() {
  if (fs.existsSync('raw.json')) {
    process.stderr.write('Using cached raw.json (delete it to re-scrape).\n');
    return JSON.parse(fs.readFileSync('raw.json', 'utf8'));
  }
  process.stderr.write('Enumerating Etc recipes...\n');
  const recipeMap = await enumerateRecipes();
  process.stderr.write(`Found ${recipeMap.size} Etc recipes.\n`);
  const recipes = {};
  const slugOf = new Map();
  let parsed = 0, skipped = 0;
  for (const [rid, rslug] of recipeMap) {
    const html = await getItem(rid, rslug);
    if (!html) { skipped++; continue; }
    const pr = parseRecipe(html);
    if (pr.result && pr.components.length) {
      recipes[pr.result.id] = { yield: pr.yield, components: pr.components.map((c) => ({ id: c.id, qty: c.qty })) };
      slugOf.set(pr.result.id, pr.result.slug);
      for (const c of pr.components) slugOf.set(c.id, c.slug);
      parsed++;
    } else skipped++;
  }
  process.stderr.write(`Parsed ${parsed} recipes (skipped ${skipped}).\n`);
  const itemIds = [...slugOf.keys()];
  process.stderr.write(`Universe: ${itemIds.length} referenced items.\n`);
  const items = {};
  for (const id of itemIds) { const html = await getItem(id, slugOf.get(id) || 'x'); items[id] = html ? parseItem(html) : null; }
  const raw = { recipes, items };
  fs.writeFileSync('raw.json', JSON.stringify(raw));
  return raw;
}

async function main() {
  const { recipes, items } = await gather();
  const itemIds = new Set(Object.keys(items).map(Number));
  const kept = [], dropped = [];
  for (const id of itemIds) {
    const it = items[id];
    const cls = classify(it && it.name);
    if (cls !== 'keep') { dropped.push({ id, name: it && it.name, reason: cls }); continue; }
    const rec = recipes[id];
    const craftable = !!rec;
    kept.push({
      id, name: it.name, grade: it.grade || 'NG', category: inferCategory(it.icon, it.name),
      iconFile: it.icon, price: it.npcSell || 0, craftable,
      yield: craftable ? rec.yield : 1, recipe: craftable ? rec.components : [], npcSell: it.npcSell || null,
    });
  }
  const iconFiles = [...new Set(kept.map((k) => k.iconFile).filter(Boolean))];
  const icons = fs.existsSync('icons.json') ? JSON.parse(fs.readFileSync('icons.json', 'utf8')) : {};
  const todo = iconFiles.filter((f) => !icons[f]);
  process.stderr.write(`Icons: ${iconFiles.length} needed, ${todo.length} to download...\n`);
  for (const f of todo) {
    try { const b = curlBuf(BASE + f); if (b && b.length > 100) icons[f] = 'data:image/png;base64,' + Buffer.from(b).toString('base64'); }
    catch (e) { process.stderr.write(`icon fail ${f}\n`); }
    await sleep(60);
  }
  fs.writeFileSync('icons.json', JSON.stringify(icons));
  for (const k of kept) { k.icon = (k.iconFile && icons[k.iconFile]) || ''; delete k.iconFile; }
  kept.sort((a, b) => a.name.localeCompare(b.name));
  fs.writeFileSync('data.json', JSON.stringify(kept, null, 0));
  fs.writeFileSync('dropped.json', JSON.stringify(dropped, null, 2));
  const byCat = {}; for (const k of kept) byCat[k.category] = (byCat[k.category] || 0) + 1;
  process.stderr.write(`\nDONE. kept=${kept.length} (craftable=${kept.filter((k) => k.craftable).length}) dropped=${dropped.length} icons=${Object.keys(icons).length}\n`);
  process.stderr.write('Categories: ' + JSON.stringify(byCat) + '\n');
}
main().catch((e) => { console.error(e); process.exit(1); });
