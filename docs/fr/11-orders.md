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

## Extrait commenté : charger le panier seulement quand il sert

```ts
const cartQuery = useCart(open && !isEditMode)
```

## Extrait commenté : après la validation du panier

```ts
onSuccess: () => {
  void queryClient.invalidateQueries({ queryKey: cartKeys.current }) // le panier est vidé
  void queryClient.invalidateQueries({ queryKey: ordersKeys.all })   // la liste a une commande de plus
}
```

## Ce que l'on apprend

- Deux schémas Zod et deux formulaires dans un même dialogue (création et modification).
- Une mutation qui invalide plusieurs caches.
- La différence entre une estimation affichée et le montant calculé par le serveur.

## Essayer

1. Ajoutez deux produits au panier, retirez-en un, puis validez.
2. Fermez le dialogue avant de valider, rouvrez-le : le panier est conservé par le backend.
3. Passez la commande à « confirmed » depuis le menu : le badge change de couleur.

## Tests

| Fichier de test | Cas |
|---|---|
| `cart.service.test.ts` | 6 |
| `orders.service.test.ts` | 8 |
| `useCart.test.tsx` | 3 |
| `useOrderMutations.test.tsx` | 6 |
| `useOrders.test.tsx` | 5 |
| `OrderFormDialog.test.tsx` | 8 |
| `OrderDetailPage.test.tsx` | 5 |
| `OrdersPage.test.tsx` | 6 |
