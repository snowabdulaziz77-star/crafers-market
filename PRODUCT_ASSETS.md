# CRAFERS MARKET — official product and store asset pipeline

## Source of truth

- Public product page: https://crafers.uz/uz/products
- Public company overview: https://crafers.uz/uz
- The public company site states that the assortment contains more than 120 positions.
- `data/catalog.json` is a public product-family index, not the complete 120+ SKU master catalogue.

## Product data required for every SKU

Import the approved internal master catalogue (Excel/CSV/API) and map each row to:
- stable SKU / item code
- exact commercial product name
- product family and category
- flavor / variant
- net weight and package dimensions
- barcode / GTIN
- approved front, back and side packshots
- verified retail price in UZS (or a clearly defined price source)
- availability / stock status
- shelf zone and shelf position
- approved short product description

Do not invent missing values. Unknown fields stay null and the UI must say that the information is pending.

## Recommended asset layout

```
assets/
  brand/
    crafers-logo-approved.svg
  store/
    reference/
      entrance-01.jpg
      aisle-01.jpg
      checkout-01.jpg
      ceiling-01.jpg
  products/
    <family-id>/
      <sku-id>/
        front.webp
        back.webp
        side.webp
        detail-01.webp
        model.glb
```

### Packshot requirements

- Use original manufacturer-provided files whenever possible.
- If only photos are available, photograph the package straight-on with the full silhouette visible.
- Prefer PNG/WebP, 1600 px or higher on the longest edge.
- Capture front, back and one side; use a neutral, even background.
- Keep package geometry and image aspect ratio accurate.
- The 3D model should use the approved packshots as texture maps; never redraw logos or package copy with AI.
- Until approved images arrive, keep the model visibly marked as a concept placeholder.

## Physical store reference photography

To recreate a specific real CRAFERS store, collect approved photos of:
- entrance and facade
- wide view of the main sales floor
- each aisle from both ends
- shelf types and shelf spacing
- checkout counter
- ceiling, lights, floor and wall finishes
- branded display stands and refrigeration units, if present

A public factory address or a generic supermarket photo is not sufficient to reconstruct a particular store interior.

## Pricing, stock and orders

- Do not use illustrative prices in the real product catalogue.
- Real price and stock must come from an approved company source.
- Checkout remains a demo until the company order API, inventory, fulfilment and payment provider are connected and tested.
- Never store payment credentials or secrets in browser JavaScript.
- Order creation must be server-side and validated against current inventory and prices.

## Current implementation notes

- The 3D scene currently uses concept geometry and non-branded shelf fillers.
- The 12 visible product-shaped objects are concept placeholders, not approved package replicas.
- The product family catalogue currently contains 32 public family names gathered from CRAFERS public pages; it is not a SKU-complete list.
- Product prices are intentionally unset until verified data is provided.
