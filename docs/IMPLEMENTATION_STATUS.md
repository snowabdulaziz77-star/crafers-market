# CRAFERS MARKET — implementation status

This file distinguishes implemented prototype features from work that requires official CRAFERS assets or company systems.

## Implemented in the current prototype

- Three.js first-person supermarket scene.
- Store shell, ceiling, architectural trim and procedural tiled floor.
- Retail gondola shelves with shelf rails, display tables and category signage.
- Checkout counter with conveyor, scanner area and customer-facing terminal props.
- ACES tone mapping, PBR-capable materials, shadows and multiple light sources.
- 32 public product-family entries in `data/catalog.json`.
- Searchable and filterable product-family catalogue.
- First-person keyboard movement, collision boundaries and mobile touch controls.
- Product focus, detail panel and concept cart interaction.
- Unverified product prices are unset; cart does not invent totals.
- Concept pack mockups are explicitly marked as awaiting official packshots.
- Product asset requirements and secure commerce integration contract are documented.

## Requires company-supplied reference material

- Exact replica of a specific CRAFERS retail store: needs approved photos, dimensions or floor plan of that store.
- Full 120+ SKU catalogue: needs the approved internal master Excel/CSV or API export.
- Accurate product packaging: needs official packshots (front/back/side) or approved 3D product assets for each SKU.
- Real product dimensions, weights, barcodes and variant names: need verified master data.
- Real prices and stock: need an approved company pricing/inventory source.

## Requires engineering and deployment work

- Browser/device QA and WebGL performance profiling.
- More complete collision geometry and navigation testing.
- Production asset optimization, loading progress and fallback handling.
- Server-side commerce API, authentication, order management and inventory sync.
- Payment provider and delivery / pickup integrations.
- Security, privacy, operational and company acceptance testing.

## Important release rule

The current build is a visual concept demo. Do not present it as a live shop or as an exact replica of a specific CRAFERS store until the missing company assets, systems and tests are complete.
