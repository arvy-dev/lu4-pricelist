// Build the STANDALONE deliverable: inline lu4-recipes.json + lu4-icons.json into the
// template so index.html opens with a plain double-click (no server, no fetch).
//
// Source of truth stays the JSON files in the project root. Workflow when updating the page:
//   1. update the data  -> lu4-recipes.json (and lu4-icons.json if icons change)
//      (or regenerate via the scrape/extend/split pipeline)
//   2. update the web    -> node build.mjs   (re-inlines the current JSON)
//
// The template keeps a fetch() fallback, so opening build/template.html under a dev
// server still works for development.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)); // build/
const root = path.resolve(here, '..');                     // project root (data + deliverable)

const RECIPES = path.join(root, 'lu4-recipes.json');
const ICONS = path.join(root, 'lu4-icons.json');
const TEMPLATE = path.join(here, 'template.html');
const OUT = path.join(root, 'index.html');

for (const f of [RECIPES, ICONS]) {
  if (!fs.existsSync(f)) { console.error(`missing ${path.basename(f)} — run: node split.mjs`); process.exit(1); }
}

const tpl = fs.readFileSync(TEMPLATE, 'utf8');
const marker = 'var INLINE_DATA = null; /*__LU4_DATA__*/';
if (tpl.indexOf(marker) === -1) { console.error('template is missing the INLINE_DATA placeholder'); process.exit(1); }

const recipes = fs.readFileSync(RECIPES, 'utf8'); // already valid JSON; embed verbatim
const icons = fs.readFileSync(ICONS, 'utf8');
JSON.parse(recipes); JSON.parse(icons); // fail loudly on malformed data before writing

// Make the JSON safe to live inside a <script> element. The only sequence that can
// prematurely close the element is "</", so escaping every "<" to its < form is
// sufficient and keeps the embedded text valid for JSON.parse-free direct evaluation.
const safe = (s) => s.replace(/</g, '\\u003c');

const inlined = `var INLINE_DATA = {recipes:${safe(recipes)},icons:${safe(icons)}}; /*__LU4_DATA__*/`;
const html = tpl.replace(marker, inlined);

fs.writeFileSync(OUT, html);
console.error(
  `Wrote index.html (${(html.length / 1024 / 1024).toFixed(2)} MB, standalone) ` +
  `<= lu4-recipes.json (${(fs.statSync(RECIPES).size / 1024).toFixed(0)} KB) + ` +
  `lu4-icons.json (${(fs.statSync(ICONS).size / 1024 / 1024).toFixed(2)} MB)`
);
