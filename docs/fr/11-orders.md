# Branche `feature/orders`

[⬅ customers](10-customers.md) · [Sommaire](01-overview.md) · [tableau de bord ➡](12-dashboard.md)

**Objectif** : un parcours en plusieurs étapes (panier, puis validation) et un cycle de vie par statut.

**Dépend de** : `feature/products` et `feature/customers`.

## Écrans

| Route | Contenu | Accès |
|---|---|---|
| `/orders` | Filtres par client et par produit, tableau, menu d'actions | Connecté |
| `/orders/:id` | Statut, client, produit, montant et lignes de la commande | Connecté |

Dans l'interface, les boutons de création, modification, statut et suppression sont réservés à `ADMIN`.

## Créer une commande

`POST /orders` ne reçoit **aucun corps** : le backend transforme le panier de l'utilisateur connecté.

```mermaid
sequenceDiagram
  participant D as OrderFormDialog
  participant B as Backend
  D->>B: GET /cart
  D->>B: POST /cart/items (produit, quantité)
  D->>B: DELETE /cart/items/{id} (si besoin)
  D->>B: POST /orders
  B-->>D: Commande avec order_number et total_amount
```

Pendant la saisie, le montant est nommé **Estimate** (total du panier). Après validation, le dialogue
affiche le **Server total**, qui fait foi.

## Modifier une commande

En modification, le dialogue présente un autre formulaire : client, produit et quantité, envoyés par
`PUT /orders/{id}`.

## Statuts

| Statut | Couleur du badge |
|---|---|
| `PENDING` | Avertissement |
| `CONFIRMED` | Succès |
| `CANCELLED` | Destructif |

Le changement passe par `PATCH /orders/{id}/status` depuis le menu d'actions.

## Panier : points d'accès

| Fonction | Point d'accès |
|---|---|
| `getCart` | `GET /cart` |
| `addItem` | `POST /cart/items` |
| `updateItem` | `PATCH /cart/items/{itemId}` |
| `removeItem` | `DELETE /cart/items/{itemId}` |
| `clearCart` | `DELETE /cart` |

`updateItem` et `clearCart` existent dans le service et les hooks, mais le dialogue ne les propose pas encore.

## Fichiers

```text
features/orders/
├── api/       cart.service.ts, orders.service.ts, useCart.ts, useOrders.ts, useOrderMutations.ts
├── dialogs/   OrderFormDialog.tsx
├── pages/     OrdersPage.tsx, OrderDetailPage.tsx
└── types/     index.ts
```

## Validation

`product_id` et `customer_id` obligatoires ; `quantity` entière et strictement positive.

## Tests

Services du panier et des commandes, hooks, dialogue en deux étapes et pages.
