# Recipe ownership ("I have the recipe — don't buy it") — design

## Problem

The Lu4 Artisan's Ledger models each recipe variant's recipe-book cost via
`recipePrice`, added **once per craft** to both the per-unit cost engine and the
favorites planner / shopping list. There is no way to say "I already have this
recipe, so don't count its cost."

## Domain rule (from the user)

Whether a recipe book is consumed depends on the **output item's type**:

- **Weapon / Armor / Jewel** → recipe is **consumed per craft**. You buy and use up
  one recipe book per craft. You may already own some copies.
- **Material** (e.g. Animal Bone → Coarse Bone Powder) and **Currency** → recipe is
  **not consumed**. Material recipes are free and always available; there is no recipe
  cost and nothing to own.

So recipe price and ownership are relevant **only for consumed (gear) recipes**.

## Behavior

A recipe is *consumed* iff the output item's `type` is `Weapon`, `Armor`, or `Jewel`.

- **Consumed recipes:** keep `recipePrice` (per craft). Add a per-recipe owned
  quantity `recipeOwned`. The planner consumes owned copies first; only the shortfall
  `max(0, crafts − recipeOwned)` reaches the shopping list. Owned copies are a shared
  pool depleted along the active plan, exactly like material `owned` inventory.
- **Non-consumed recipes (Material/Currency):** `recipePrice` is excluded from the
  per-unit cost engine and the planner emits no recipe line. No owned tracking. This
  corrects today's incorrect per-craft over-counting of material recipe prices.

## Data model

Add to each object in `recipes[]`:

| Field | Type | Notes |
|---|---|---|
| `recipeOwned` | number ≥ 0 | Recipe books on hand. Meaningful only for consumed recipes. Default 0. |

Persists via the existing `editedRecipes` path: localStorage (live) and **Save prices
(JSON)** (permanent, baked on rebuild). `exportData` already serializes every recipe
field except `icon`, so no serialization plumbing is needed.

## Implementation points (`build/template.html`)

1. **Helper:** `recipeConsumed(m)` = `m.type` ∈ {Weapon, Armor, Jewel}.
2. **Normalize:** default `r.recipeOwned` to 0 in both the baked-in and the
   localStorage-override normalization passes.
3. **Cost engine:** in `craftCost` and `recipeCost`, seed the per-craft sum with
   `recipePrice` only when the recipe is consumed; otherwise 0. `recipeCost` gains a
   `consumed` argument (callers pass `recipeConsumed(m)`).
4. **Planner (`explode`):** emit the 📜 recipe line only for consumed recipes; net
   `crafts` against an owned pool keyed `"recipe:"+id`; line cost and shopping-list
   entry use the net. Seed the pool from the chosen variant's `recipeOwned` in the
   `ownedLeft` construction in `favCardHTML`.
5. **Recipe-line render:** show "of N (have M)" when owned reduces the need.
6. **UI:** show the 📜 recipe-price control plus a new **owned** input (number, or `+N`
   to add) only for consumed recipes — in both the general-list recipe drawer and the
   favorites variant rows. Material recipes show neither.
7. **Events:** handle `data-recowned` inputs in the general list and favorites (input =
   overwrite + re-render planner; change = `applyQtyAdd` + full render), marking
   `editedRecipes` so the value persists.

No changes needed to `build/build.mjs`, `split.mjs`, or `validate.mjs` (all permissive;
the validate cost mirror already ignores recipe price).

## Out of scope

- Per-unit amortization of a non-consumed recipe's one-time cost (excluded entirely).
- Tracking which specific crafts consumed which owned copies (only counts matter).

## Verification

- Rebuild via `node build/build.mjs`; run `node build/validate.mjs` (syntax + cost engine).
- Spot-check: a gear item crafted ×N with `recipeOwned = k` shows `N−k` recipe books in
  the shopping list; a material craft shows no recipe line and no recipe cost.
