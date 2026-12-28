# Branch `feature/orders`

[⬅ customers](10-customers.md) · [Table of contents](01-overview.md) · [dashboard ➡](12-dashboard.md)

**Goal**: a multi-step flow (cart, then checkout) and a status lifecycle.

**Depends on**: `feature/products` and `feature/customers`.

## Screens

| Route | Content | Access |
|---|---|---|
| `/orders` | Customer and product filters, table, action menu | Signed in |
| `/orders/:id` | Status, customer, product, amount and order lines | Signed in |

In the interface, create, edit, status and delete controls are reserved for `ADMIN`.

## Creating an order

`POST /orders` takes **no body**: the backend turns the signed-in user's cart into an order.

```mermaid
sequenceDiagram
  participant D as OrderFormDialog
  participant B as Backend
  D->>B: GET /cart
  D->>B: POST /cart/items (product, quantity)
  D->>B: DELETE /cart/items/{id} (if needed)
  D->>B: POST /orders
  B-->>D: Order with order_number and total_amount
```

While building it, the amount is labelled **Estimate** (cart total). After checkout the dialog shows the
**Server total**, which is authoritative.

## Editing an order

In edit mode the dialog shows another form: customer, product and quantity, sent with `PUT /orders/{id}`.

## Statuses

| Status | Badge colour |
|---|---|
| `PENDING` | Warning |
| `CONFIRMED` | Success |
| `CANCELLED` | Destructive |

Changes go through `PATCH /orders/{id}/status` from the action menu.

## Cart endpoints

| Function | Endpoint |
|---|---|
| `getCart` | `GET /cart` |
| `addItem` | `POST /cart/items` |
| `updateItem` | `PATCH /cart/items/{itemId}` |
| `removeItem` | `DELETE /cart/items/{itemId}` |
| `clearCart` | `DELETE /cart` |

`updateItem` and `clearCart` exist in the service and hooks, but the dialog does not offer them yet.

## Files

```text
features/orders/
├── api/       cart.service.ts, orders.service.ts, useCart.ts, useOrders.ts, useOrderMutations.ts
├── dialogs/   OrderFormDialog.tsx
├── pages/     OrdersPage.tsx, OrderDetailPage.tsx
└── types/     index.ts
```

## Validation

`product_id` and `customer_id` are required; `quantity` is a positive integer.

## Tests

Cart and order services, hooks, the two-step dialog and pages.
