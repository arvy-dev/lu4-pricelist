// Split the combined data.json into two reusable, standalone JSON files:
//   lu4-icons.json   : { "<id>": "data:image/png;base64,..." }   (icon map by item id)
//   lu4-recipes.json : the item/recipe array WITHOUT embedded icons (lightweight, reusable)
// The HTML links both at runtime. This keeps the large icon blobs separate from the
// data so the recipe/price data can be reused elsewhere.
import fs from 'node:fs';

const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));

const icons = {};
const recipes = data.map((m) => {
  if (m.icon) icons[m.id] = m.icon;
  const { icon, recipe, yield: y, ...rest } = m; // drop embedded icon + legacy fields
  return rest; // keeps id,name,grade,category,type,price,craftable,recipes,npcSell
});

fs.writeFileSync('lu4-icons.json', JSON.stringify(icons));
fs.writeFileSync('lu4-recipes.json', JSON.stringify(recipes, null, 2));

console.error(`lu4-recipes.json: ${recipes.length} items (${(fs.statSync('lu4-recipes.json').size / 1024).toFixed(0)} KB)`);
console.error(`lu4-icons.json:   ${Object.keys(icons).length} icons (${(fs.statSync('lu4-icons.json').size / 1024).toFixed(0)} KB)`);
