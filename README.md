# Lu4 Artisan's Ledger — Crafting Price / Build‑vs‑Buy Tool

A web tool that holds your market prices for Lu4 crafting materials **and** craftable
B/A‑grade weapons, armor, and jewels, and computes **craft cost vs. buy cost**
recursively — taking the cheaper path per sub‑item. Reproduces the manual Bellion
Cestus build‑vs‑buy analysis automatically for any item.

**🔗 Live page:** https://arvy-dev.github.io/lu4-pricelist/ · **🇱🇹 Lietuviškas gidas:** [NAUDOJIMAS.md](NAUDOJIMAS.md)

## Files (keep together in one folder)

| File | What it is |
|---|---|
| **`index.html`** | The app — **standalone**. The data is inlined at build time, so it opens with a plain double‑click (no server). ~3 MB. |
| **`lu4-recipes.json`** | Reusable data and **source of truth**: every item with `id, name, grade, category, type, price, craftable, recipes[], npcSell`. **No icons** (small, ~290 KB). This is where prices live. |
| **`lu4-icons.json`** | Reusable icon map and source of truth: `{ "<id>": "data:image/png;base64,…" }` (~2.7 MB). |

The recipe/price data and the icons stay in **separate standalone JSON files** so they can
be reused by other tools. `build/build.mjs` inlines both into the deliverable HTML.

## Running it

Just **double‑click `index.html`** (or open it in any browser). No server required —
the data is baked in.

> The raw `build/template.html` is *not* standalone (its data placeholder is empty); it falls
> back to fetching the JSON files, so it only works under a dev server (`node build/serve.mjs`,
> `npx serve`, or VS Code *Live Preview*). Use the built `index.html` for normal use.

## Updating: JSON first, then rebuild the page

The JSON files are the source of truth. To change what the page shows:

```bash
# 1. edit the data (prices/recipes in lu4-recipes.json, icons in lu4-icons.json)
#    — or regenerate them via the scrape/extend/split pipeline below
# 2. re-inline into the standalone page:
node build/build.mjs
```

`build.mjs` validates both JSON files, then writes a fresh standalone `index.html`.

## Using it

- **Light / dark theme**: the ☾/☀ switch in the header toggles a parchment light theme; the
  choice is remembered per browser (applied before first paint, so no flash on reload).
- **Default view shows basic crafting materials only** (Ore, Crystal, Gemstone, Leather/Cloth,
  Bone, Reagent, Fuel, Alloy, Varnish, Mold, Frame, Misc — 77 items). Weapons, armor, jewels and
  their gear‑specific parts (named blades/edges/gemstones) appear once you **search** or pick any
  **filter**, or hit **Show all items** in the basics bar.
- Edit any **Buy price** (shorthand `k`/`kk`/`kkk`, e.g. `3.5kk`). Everything recomputes live.
- **Effective cost** = cheaper of buy vs. craft. The **Decision** badge shows ⚒ craft / 🛒 buy + saving.
- **Owned** column: record how many you already have. Type a plain number to set it, or prefix with
  **`+`** to add to the current amount (e.g. `+50` on `100` → `150`). Works in the favorites tree too.
- **🗒 note**: attach a freeform inline note per item (last seller, where to farm, …).
- **🧮 price calculator**: any priced row has a calculator button that opens a popup — enter any
  quantity (plain number or `k`/`kk` shorthand, plus ×10/×100/×1k/×10k quick chips) to see the
  **total at that item's buy price**. Pure buy math, no recipe/crafting. Close with ✕, click‑outside, or Esc.
- Expand a craftable row to see its **recipe(s)**. Gear with multiple recipes (e.g. a 60% and a
  100% variant) shows each, with **materials‑only** and **success‑adjusted (expected)** totals
  (`materials ÷ success%`). Craftable components drill down through the tree (click a component),
  or hit **⤢ Expand all to raw materials** to recursively expand the whole recipe at once. Adena = 1/unit.
- Filters: search · **type** (Material/Weapon/Armor/Jewel) · category · grade · status. “Edit qty” toggles component‑quantity editing.
- **Edits auto-save in your browser** (localStorage) and survive a refresh — favorites, owned,
  notes, prices, and edited recipe quantities. **Save prices (JSON)** downloads an updated
  `lu4-recipes.json` to make edits **permanent / portable** (replace the file and rebuild).
  **Reset edits** clears the browser copy and reloads the baked-in data. **Copy JSON** is a
  clipboard fallback. (localStorage is per-browser; baking into the JSON is how edits move between
  machines or survive a rebuild.)

### ★ Favorites & build planner

- Click the **★** on any item to pin it to the **Favorites** panel at the top.
- Each favorite has a **Craft × N** quantity — set it to plan, e.g., crafting 10 weapons at once.
- Expand a favorite to see the **full required‑materials tree** (net of what you own) plus an
  aggregated **shopping list** of everything still to acquire, with a grand total.
- **Each row's bold cost is your remaining spend** — the purchases still left for that item given
  your inventory beneath it. An item you can craft entirely from owned materials shows **✓ 0** (you
  won't buy it — you'll craft it from stock), and partially‑owned rows show only the shortfall. The
  bold numbers add up to the card's **To buy** total. The small **buy X · craft Y** beside each row
  stays as market reference prices (unit‑based, for build‑vs‑buy comparison).
- **Every material shows both a buy and a craft price** (line cost for the needed qty), even when
  it's cheaper to craft — the cheaper option is highlighted. The card shows **To buy** = the
  shopping‑list total (raw materials for one clean pass); **of N (own some)** appears when your
  inventory reduces it; and **expected ≈ N (incl. success rate)** = materials ÷ success%, the
  estimated spend once you account for failed crafts. With empty inventory, **To buy** equals the
  shopping‑list total and only **expected** is higher (it bakes in the retry cost of low‑success recipes).
- The favorited item's **recipe is always shown**, even if it has a buy price. Sub‑trees that
  aren't on the cheapest plan (e.g. the recipe under an item it's cheaper to buy) are shown dimmed
  as "what it would take to craft instead". You can **edit the buy price right in the tree** (the
  `buy` input on each row) as well as the owned quantity.
- Each craftable row in the tree has an **inline ▶ caret to expand / collapse** that branch, so you
  can fold parts of a deep recipe while you work.
- **Recipe variant picker**: for items with more than one recipe (e.g. a 100% and a 60% version),
  the favorite shows each variant's cost and lets you choose which to use — or **Auto** (cheapest).
  The choice is **global** (drives the item's effective cost everywhere) and saved.
- **Recipe price & ownership** — recipe books are only relevant for **finished gear** (Weapon, Armor,
  Jewel), which **consume one recipe per craft**. Material recipes (e.g. Animal Bone → Coarse Bone
  Powder) are permanent/free: they have no recipe cost and show no recipe controls. For gear, each
  variant has an editable **📜 recipe price** plus an **own** count — set how many recipe books you
  already hold (a number, or `+N` to add, like the Owned column). The planner consumes your owned
  recipes first and only the shortfall (`crafts − owned`) is added to the materials tree and shopping
  list (the recipe line shows "have N"). The recipe price still contributes to the per‑unit craft cost
  for gear. The same recipe‑price/own controls appear in the general‑list recipe drawer.
- Enter **owned** quantities anywhere in the tree (or in the main Owned column). Inventory is
  netted **MRP‑style**: owning an intermediate (e.g. blades) removes the need to make those and
  **prunes the sub‑tree beneath them**; remaining quantities and remaining purchase cost recompute
  up and down the tree along the cheaper craft‑vs‑buy path.
- Notes/Owned/Favorites/Craft‑qty **auto‑save in the browser** (survive refresh); to bake them in
  permanently use **Save prices (JSON)** → replace `lu4-recipes.json` → `node build/build.mjs`.
- *Simplifications:* each favorite nets against your full inventory independently (favorites don't
  compete for shared stock); material counts are nominal (success‑rate inflates only the cost figure).

## Coverage

- **376 items**: 77 general materials + 5 gemstones, plus **149 craftable B/A weapons, armor & jewels**
  and the parts/materials they consume (180 craftable overall, 147 with multiple recipes).
- Consumables (arrows/shots/potions), containers, and non‑B/A gear are excluded.
- Seed prices come from NPC sell value (and your supplied list) — adjust to live market.

## Regenerating / extending the data (`build/`)

```bash
node scrape.mjs        # general materials   -> data.json (+ raw.json/icons.json caches)
node extend.mjs        # add Gemstones D–S (or: node extend.mjs <id> …)
node scrape-gear.mjs   # B/A weapons/armor/jewels + parts (resumable via gear-*.json) -> merges data.json
node apply-prices.mjs  # reset to 0 and apply the operator price list
node split.mjs         # data.json -> lu4-recipes.json + lu4-icons.json
node build.mjs         # template.html -> index.html
node validate.mjs      # JSON + JS-syntax + cost-engine checks (incl. Bellion Cestus)
node serve.mjs         # local server on http://localhost:8099 for testing
```

`scrape-gear.mjs` enumerates B/A weapon/armor/accessory recipes, keeps results whose
**item‑page grade** is B or A, then BFS‑crawls the closure of parts/materials (following
each item's own recipe links). It validates every fetch against its canonical id (the
wiki intermittently serves wrong pages) and parses recipes depth‑aware (direct components
only, not nested accordion children). All data from masterwork.wiki (Lu4).

## Data model (per item, in `lu4-recipes.json`)

```js
{ id, name, grade, category,
  type: "Material" | "Weapon" | "Armor" | "Jewel" | "Currency",
  price,                 // editable buy price
  craftable,
  recipes: [ { name, successRate, yield, recipePrice, recipeOwned, components: [ { id, qty } ] } ],  // 0..n; recipePrice/recipeOwned apply only to consumed (gear) recipes — recipeOwned = books on hand
  npcSell,
  fav,                   // pinned to the Favorites panel (bool)
  owned,                 // inventory on hand (number)
  note,                  // freeform inline note (string)
  craftQty,              // craft-target multiplier for the planner (number, default 1)
  chosenRecipe }         // index of the recipe variant to use, or null = auto/cheapest
```

Computed at runtime (memoized, cycle‑guarded):
`craftCost(mode)` = min over recipes of `Σ(effective(component,mode) × qty) / yield`
(plus `recipePrice` per craft for consumed/gear recipes only),
and for `mode="adj"` divided by `successRate/100`.
`effective = min(price, craftCost)`. Decisions use the adjusted (expected) cost.
