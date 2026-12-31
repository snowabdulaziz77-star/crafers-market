# CRAFERS MARKET — secure commerce API contract (proposal)

This is an integration contract for the future backend. It is documentation, not a live payment or ordering implementation.

## Principles

- Browser code is untrusted. Never accept a client-submitted total as authoritative.
- Prices and inventory must be read from the company's current approved source.
- Validate each SKU, quantity, price and stock level on the server when quoting and again when creating an order.
- Do not place API secrets, payment keys or internal credentials in frontend JavaScript.
- Store only the minimum customer data required for fulfilment and follow company privacy rules.
- Use idempotency keys for order creation to avoid duplicate orders.

## Proposed endpoints

### GET /api/v1/catalog
Returns active, approved products with category and public display data.

### GET /api/v1/products/{sku}
Returns the approved product record for one SKU.

### POST /api/v1/cart/quote
Request: SKU and quantity pairs, plus selected fulfilment mode.
Response: server-calculated line prices, availability, taxes/fees if applicable, and quote expiry.
The server ignores any client-provided unit price or total.

### POST /api/v1/orders
Creates an order from a valid quote. Re-check stock and price before accepting.
Requires customer contact and delivery/pickup details according to company policy.
Returns order ID and current order state.

### GET /api/v1/orders/{orderId}
Returns order status for an authorized customer or staff member.

### POST /api/v1/inventory/sync
Private service-to-service endpoint only. Requires server-side authentication and audit logging.

## Order lifecycle proposal

`draft → quoted → accepted → processing → ready_for_pickup / out_for_delivery → completed`

Also support `cancelled` and `rejected` states with clear reasons.

## Still needed from CRAFERS

- Approved API documentation or ERP/POS integration details.
- Product master data and pricing source.
- Inventory availability source.
- Order acceptance and fulfilment workflow.
- Approved payment provider and settlement process.
- Delivery zones, fees, pickup locations and customer support rules.
- Security and privacy review by the company's technical owner.
