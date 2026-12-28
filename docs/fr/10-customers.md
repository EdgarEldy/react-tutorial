# Branche `feature/customers`

[⬅ products](09-products.md) · [Sommaire](01-overview.md) · [orders ➡](11-orders.md)

**Objectif** : des données réservées aux utilisateurs connectés, avec recherche et requêtes liées.

**Dépend de** : `feature/core-architecture`.

## Écrans

| Route | Contenu | Accès |
|---|---|---|
| `/customers` | Recherche par nom, tableau, pagination par 10 | Connecté |
| `/customers/:id` | Coordonnées, total cumulé, produits commandés, historique paginé | Connecté |

Créer, modifier et supprimer exigent le rôle `ADMIN`. Tous les appels utilisent `api`.

## Les deux requêtes du détail

| Requête | Point d'accès | Donne |
|---|---|---|
| Fiche | `GET /customers/{id}` | Coordonnées, `total`, `products` (une ligne par commande) |
| Historique | `GET /customers/{id}/orders` | Commandes paginées avec statut et montant |

Elles sont indépendantes : une erreur sur l'historique n'empêche pas d'afficher la fiche.

## Recherche

Le paramètre `search` est envoyé 300 ms après la dernière frappe, puis la liste revient à la page 0. Une
recherche vide n'est pas transmise.

## Fichiers

```text
features/customers/
├── api/       customers.service.ts, useCustomers.ts, useCustomerMutations.ts
├── dialogs/   CustomerFormDialog.tsx
├── pages/     CustomersPage.tsx, CustomerDetailPage.tsx
└── types/     index.ts
```

## Validation

| Champ | Règle |
|---|---|
| `first_name`, `last_name`, `address` | Obligatoires |
| `email` | Format e-mail ; l'unicité est vérifiée par le backend |
| `telephone` | `^\+?[0-9()\-\s]{7,20}$` |

## Erreurs

Les erreurs de champ sont placées sur les champs concernés ; le message du backend s'affiche aussi en bas
du dialogue. Une suppression refusée est signalée sous la ligne.

## Tests

Service, hooks, mutations, pages et dialogue.
