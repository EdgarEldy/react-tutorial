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

## Code excerpt: load the cart only when needed

```ts
const cartQuery = useCart(open && !isEditMode)
```

## Code excerpt: after checkout

```ts
onSuccess: () => {
  void queryClient.invalidateQueries({ queryKey: cartKeys.current }) // the cart is emptied
  void queryClient.invalidateQueries({ queryKey: ordersKeys.all })   // one more order in the list
}
```

## What you learn

- Two Zod schemas and two forms in one dialog (create and edit).
- A mutation that invalidates several caches.
- The difference between a displayed estimate and the amount computed by the server.

## Try it

1. Add two products to the cart, remove one, then check out.
2. Close the dialog before checkout and reopen it: the backend kept the cart.
3. Set the order to "confirmed" from the menu: the badge changes colour.

## Tests

| Test file | Cases |
|---|---|
| `cart.service.test.ts` | 6 |
| `orders.service.test.ts` | 8 |
| `useCart.test.tsx` | 3 |
| `useOrderMutations.test.tsx` | 6 |
| `useOrders.test.tsx` | 5 |
| `OrderFormDialog.test.tsx` | 8 |
| `OrderDetailPage.test.tsx` | 5 |
| `OrdersPage.test.tsx` | 6 |
