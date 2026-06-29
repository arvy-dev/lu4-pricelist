# Lu4 Ledger — Favorites + Inventory Planning (Design)

Date: 2026-06-25
Status: Approved

## Goal

Make the Lu4 Artisan's Ledger usable as a personal crafting planner: default to basic
materials, let any item be favorited and planned (with a craft-target quantity), track
owned inventory through the full crafting tree with MRP-style netting, and attach freeform
notes per material.

## Decisions (locked)

- **Default view** = "basic" materials only: `type === "Material" && category !== "Material"`
  (Ore, Crystal, Gemstone, Leather/Cloth, Bone, Reagent, Fuel, Alloy, Varnish, Mold, Frame,
  Misc — 77 items). Weapons, Armor, Jewels, and the catch-all `category === "Material"` gear
  parts (named blades/edges/gemstones) are hidden until the user searches or picks a filter.
- **Persistence** = same mechanism as `price`: new fields live in the in-memory data, are
  written by the existing **Save prices (JSON)** export, and become permanent when the JSON
  is replaced and `node build/build.mjs` re-inlines it into the standalone HTML. No
  localStorage.
- **Owned netting** = full MRP-style: owning an intermediate prunes its sub-tree; remaining
  quantity and remaining purchase cost recompute up and down the tree along the cheapest
  craft-vs-buy path.

## New per-item data fields

Defaulted in `start()` normalization; auto-included by `exportData()` (which copies all keys
except `icon`); trigger the existing dirty flag on edit.

| field | type | meaning | default |
|---|---|---|---|
| `fav` | boolean | shown in the Favorites panel | `false` |
| `owned` | number | inventory on hand (global per material) | `0` |
| `note` | string | freeform inline note (last seller, etc.) | `""` |
| `craftQty` | number | craft-target multiplier (meaningful on favorites) | `1` |

## Default-view filtering

- `isBasic(m) = m.type === "Material" && m.category !== "Material"`.
- The main table shows only basic items when **no** search term and **no** type/category/
  status filter is active. Any active search/filter searches across all items.
- A small "showing basics — show all" affordance toggles a `showAll` override.
- Favorites always appear in the Favorites panel regardless of the basics filter.

## Main-table additions (compact)

- ★ favorite toggle on every row.
- Inline **owned** number input on every row (binds to `m.owned`).
- Inline **note**: a 🗒 toggle reveals a text input under the item; a marker shows when a
  note is present.

## Favorites panel

Pinned section above the main ledger. Each favorite card:

- icon · name · grade · **Craft ×[qty]** input (`craftQty`) · summary "Remaining to buy: <cost>"
  · expand caret.
- Expanded:
  - **Net-requirements tree** (top-down, indented). Per node: name · required (net) qty ·
    owned input · remaining-to-collect · remaining cost · craft/buy tag.
  - **Shopping list** (aggregate): each distinct still-needed material → qty + cost, plus a
    grand total.

## Netting algorithm (per favorite, target qty Q)

1. Decide the cheapest path per node via the existing `decide()` / cheapest-recipe logic.
2. Walk top-down with a working copy of each material's `owned`:
   - `net = max(0, needed − owned_available)`; consume the allocated amount from the working copy.
   - `net === 0` → prune the sub-tree (already owned).
   - craft node → `crafts = ceil(net / yield)`; each component needs `crafts × comp.qty`; recurse.
   - buy node → purchase leaf: qty `net`, cost `net × price`.
3. "Remaining to buy" = sum of purchase-leaf costs. Cycle-guarded (reuse existing guard).

### Known simplifications (intentional, revisit later if wanted)

- Each favorite nets against the full `owned` independently; favorites do not compete for
  shared stock.
- Material quantities are nominal (yield only). Success-rate inflation of *quantities* is not
  applied; only cost uses the existing expected-cost figure.

## Files

- `build/template.html` — all UI, CSS, data-model defaults, filtering, favorites panel, netting.
- `node build/build.mjs` — rebuild the standalone `lu4-price-tool.html`.
- `README.md` — data-model table + feature notes.
- Build/validate pipeline unchanged; `node build/validate.mjs` must still pass.
