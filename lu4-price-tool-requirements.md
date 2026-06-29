# Lu4 Crafting Material Price Tool — Requirements

## 1. Purpose

A single‑page, offline tool that holds the market price of every **general crafting material** in Lu4, shows each material with its icon, and — for craftable materials — displays a crafting table that automatically computes **craft cost vs. buy cost** and uses the cheaper one. The operator adjusts prices by hand as the market moves and re‑saves the file.

The tool reproduces, automatically and for any item, the build‑vs‑buy / recipe‑cost analysis currently done manually (e.g. the Bellion Cestus comparison).

## 2. Hard constraints

1. **One file.** Everything (markup, styles, scripts, data, icons) lives in a single `.html` file. No external CSS/JS/image requests; works with no internet connection.
2. **No database, no server.** No backend, no API calls at runtime, no IndexedDB. Pure client‑side.
3. **No browser storage as the source of truth.** `localStorage`/`sessionStorage` are not used for persistence.
4. **Persistence = edit‑and‑re‑save the HTML.** See §5.
5. **Icons embedded as base64.** Every material icon is inlined as a `data:` URI so the file is fully self‑contained.

## 3. Data model

All material data is held in one JavaScript array embedded in a `<script>` block in the HTML. Each material object:

| Field | Type | Notes |
|---|---|---|
| `id` | number | Matches the masterwork.wiki Lu4 item id (for reference/links). |
| `name` | string | Display name, e.g. "Mithril Alloy". |
| `grade` | string | `NG`, `D`, `C`, `B`, `A`, `S`. |
| `category` | string | e.g. Ore, Bone, Varnish, Fuel, Gemstone, Crystal, Reagent, Alloy, Leather/Cloth, Misc. |
| `icon` | string | base64 `data:` URI of the item icon. |
| `price` | number | **Editable.** Player‑market buy price. |
| `craftable` | boolean | True if a general recipe produces it. |
| `yield` | number | Units produced per craft (default 1). |
| `recipe` | array | List of `{ id, qty }` components (other materials by id). Empty if not craftable. |
| `npcSell` | number? | Optional reference value. |
| `note` | string? | Optional free text. |

## 4. Computed values (runtime, not stored)

- `craftCost(material)` = `Σ( effectiveCost(component) × qty ) / yield`, computed **recursively** over the recipe tree. Memoize to avoid recomputation; guard against cycles.
- `effectiveCost(material)` = `min(price, craftCost)` when craftable **and** all components have prices; otherwise `price`.
- Each material exposes which path is cheaper (**buy** vs **craft**) and the saving, so the UI can highlight it — exactly the "craft Mithril Alloy 59,300 vs buy 74,900" decision, generalized.
- If any component price is missing, surface a clear "price missing" flag rather than computing a wrong total.

## 5. Persistence — edit‑and‑re‑save the HTML

- Prices (and editable fields) are changed in‑page via input fields; changes update the in‑memory data array.
- A prominent **“Download updated HTML”** button regenerates the complete HTML — re‑serializing the current data array (with new prices) back into the embedded `<script>` block — and triggers a download of the full file.
- The operator saves the downloaded file over the previous one. On next open, the new prices are baked in.
- An **unsaved‑changes indicator** warns when edits have been made but not yet downloaded (e.g. a dot on the Save button + `beforeunload` prompt).
- Nice‑to‑have fallback: a "Copy data JSON" button to clipboard, in case download is blocked.

## 6. One‑page UI

### 6.1 Layout
- **Header bar:** title, "Download updated HTML" (save) button + unsaved indicator, global search box, category filter, grade filter.
- **Main:** a table/grid of materials, one row per material.

### 6.2 Material row
- Icon (embedded) | Name + grade chip | Category | **editable price input** | effective (cheaper) cost | craft/buy badge | expander.
- Expander reveals the **crafting table** for craftable materials (§6.3). Non‑craftable rows have no expander.

### 6.3 Crafting table (per craftable material)
For the selected material's recipe, a sub‑table:

| Component icon | Component name | Qty | Unit effective cost | Line cost |
|---|---|---|---|---|

Footer rows: **Craft total**, **Buy price**, **Cheaper = X (saving Y)**. Components that are themselves craftable link/expand to their own crafting tables (drill‑down through the tree).

### 6.4 Editing behavior
- Price inputs accept numbers; support shorthand parsing for `k`/`kk`/`kkk` (e.g. `74900`, `3.5kk`) — optional but convenient.
- Editing any price live‑recomputes all dependent craft costs and effective costs across the page.
- Optional: inline‑editable `qty`/`recipe`/`category` behind an "edit mode" toggle (prices are the primary editable field).

### 6.5 Search & filter
- Free‑text name search, plus category and grade filters — essential because the full general‑material list is large.

## 7. Material scope — "general materials" only

**Include** general crafting materials, e.g.: ores (Iron, Mithril, Oriharukon…), bones (Animal Bone, Coarse Bone Powder), fuels (Coal, Charcoal, Cokes, Synthetic Cokes), varnishes (Varnish, Varnish of Purity), purity stones, leather/suede/cloth (Suede, High‑Grade Suede, Leather, Thread, Metallic Fiber…), gems & crystals (Crystal D/C/B/A/S, Gemstone D/C/B…), reagents (Enria, Asofe, Mold Glue/Lubricant/Hardener, Maestro Holder…), and general alloys/intermediates (Steel, Mithril Alloy…).

**Exclude** item‑specific parts: weapon blades/edges/heads (e.g. "Bellion Cestus Edge"), armor‑piece parts, and any component used only to craft one specific finished weapon/armor. Finished weapons/armor and their recipes are out of scope.

### Inclusion rule of thumb
A material is "general" if it is a reusable ingredient that appears across many recipes and is itself a raw or intermediate crafting good — not a part named after, or unique to, a single finished item.

## 8. Data‑gathering task (seeding the table)

A one‑time (repeatable) task to populate the data array:

1. Enumerate the Lu4 item database (masterwork.wiki, item search, type *Material*).
2. Keep only general materials per §7; drop item‑specific parts.
3. For each kept material capture: `id`, `name`, `grade`, `category`, icon (download → base64), and `recipe` (components + qty + yield) if a general recipe exists.
4. Resolve recipes to reference other materials by `id` so the tree links up.
5. Emit the final array pre‑loaded into the HTML with placeholder/seed prices the operator then adjusts.

Deliverable of this task: the embedded data array fully populated so prices can be edited from day one.

## 9. Non‑functional

- **Self‑contained & offline:** opens by double‑click from local disk; no network.
- **Performance:** smooth with several hundred materials and nested recipe trees (memoized cost calc).
- **Browser:** modern desktop Chrome/Edge/Firefox.
- **Resilience:** missing prices and recipe cycles handled gracefully with visible flags, never silent wrong totals.
- **File size:** acceptable to be large due to embedded icons; keep icons at the 64px wiki size.

## 10. Out of scope (v1)

- Finished weapon/armor recipes and the failure‑rate / recipe‑consumption weapon comparison (a possible v2 layer on top of these material costs).
- Multi‑user sync, cloud save, price history/graphs.
- Auto‑fetching live market prices.

## 11. Open questions

- Should craft cost assume **buying** sub‑materials, **crafting** them (recursive min), or show both? (Current spec: recursive `min`, matching the manual analysis.)
- Do you want grade‑colored name chips (D/C/B/A/S) like in‑game?
- Should the tool also store a second price column (e.g. NPC sell, or "my buy" vs "my sell")?

---

## v2 addendum (in progress) — B/A finished gear

Per later request, the tool is being extended beyond general materials to include **craftable B‑ and A‑grade weapons, armor, and accessories ("jewels")** and the parts they consume, for full build‑vs‑buy:

- Each item may have **multiple recipes** (e.g. a 60% and a 100% variant); stored as `recipes: [{ name, successRate, yield, components:[{id,qty}] }]`.
- Two craft‑cost figures are shown: **materials‑only** and **success‑adjusted (expected)** = materials ÷ successRate.
- `type` field: `Material` | `Weapon` | `Armor` | `Jewel` | `Currency` (Adena modelled as fixed unit cost 1).
- Item‑specific parts (blades, fabrics, etc.) become their own craftable rows so trees fully resolve.
