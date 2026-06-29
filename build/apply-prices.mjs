// Reset all material buy prices to 0, then apply the operator's price list.
import fs from 'node:fs';

const LIST = {
  'Suede': 85, 'Thread': 60, 'Crystal D': 350, 'Crystal C': 3020, 'Soul Ore': 300,
  'SSC': 12.57, 'Doom light armor recipe': 8_000_000, 'BEWC': 6_500_000, 'Tarbar dual +4': 7_000_000,
  'Varnish': 950, 'Animal Bone': 750, 'Coarse Bone Powder': 7750, 'Iron Ore': 550, 'Steel': 7500,
  'Metalic Fiber': 450, 'Enria': 45_000, 'Asofe': 19_500, 'Orihakun Ore': 17_000, 'Stone of Purity': 12_450,
  'Mithril Alloy': 74_900, 'Varnish of Purity': 44_800, 'Bellion Cestus Edge': 150_000, 'Mithril Ore': 6500,
  'Crafted Leather': 19_400, 'Leather': 2550, 'Durable Metal Plate': 51_000, 'Mold Glue': 2400,
  'Mold Lubricant': 11_000, 'Cokes': 3500, 'Coal': 1490, 'Synthetic Cokes': 34_555, 'Charcoal': 150,
  'Animal Skin': 450, 'Crystal B': 18_350, 'Gemstone B': 13_500, 'Bellion Cestus Recipe 60%': 3_500_000,
  'Bellion Cestus Recipe 100%': 17_000_000, 'Mold Hardener': 195_000, 'High-Grade Suede': 1700,
};
const ALIASES = {
  'crystal d': 'Crystal (D-Grade)', 'crystal c': 'Crystal (C-Grade)', 'crystal b': 'Crystal (B-Grade)',
  'metalic fiber': 'Metallic Fiber', 'orihakun ore': 'Oriharukon Ore', 'bellion cestus edge': 'Bellion Cestus Edge',
};

const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));
const byNameLc = new Map(data.map((m) => [m.name.toLowerCase(), m]));
data.forEach((m) => { m.price = 0; });
const applied = [], unmatched = [];
for (const [k, v] of Object.entries(LIST)) {
  const target = (ALIASES[k.toLowerCase()] || k).toLowerCase();
  const m = byNameLc.get(target);
  if (m) { m.price = v; applied.push(`${m.name} = ${v.toLocaleString('en-US')}`); }
  else unmatched.push(`${k} = ${v}`);
}
fs.writeFileSync('data.json', JSON.stringify(data));
console.error(`APPLIED ${applied.length}:`); applied.sort().forEach((s) => console.error('  ' + s));
console.error(`\nUNMATCHED ${unmatched.length}:`); unmatched.forEach((s) => console.error('  ' + s));
console.error(`\nTotal ${data.length}; priced ${data.filter((m) => m.price > 0).length}`);
