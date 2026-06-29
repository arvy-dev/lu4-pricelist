import fs from 'node:fs';
const SRC = process.argv[2];
const h = fs.readFileSync(SRC, 'utf8');
const m = h.match(/<script id="lu4-data"[^>]*>([\s\S]*?)<\/script>/);
if (!m) { console.error('NO DATA SCRIPT'); process.exit(1); }
const raw = m[1].replace(/<\\\//g, '</');
const data = JSON.parse(raw);
console.error('restored items:', data.length, '| recipes[]?', !!data[0].recipes, '| recipe?', !!data[0].recipe);
console.error('priced:', data.filter((x) => x.price > 0).length,
  '| Mithril Alloy:', (data.find((x) => x.name === 'Mithril Alloy') || {}).price,
  '| Gemstone B:', (data.find((x) => x.name === 'Gemstone B') || {}).price);
fs.writeFileSync('data.json', JSON.stringify(data));
console.error('-> wrote data.json (' + data.length + ' items)');
