# Branche `feature/products`

[⬅ categories](08-categories.md) · [Sommaire](01-overview.md) · [customers ➡](10-customers.md)

**Objectif** : une liste filtrable côté serveur et la gestion d'un conflit de modification.

**Dépend de** : `feature/categories`.

## Écrans

| Route | Contenu | Accès |
|---|---|---|
| `/products` | Tableau avec filtres et pagination | Public |
| `/products/:id` | Image principale, prix, statut, description, galerie | Public |

Créer, modifier et supprimer exigent le rôle `ADMIN`.

## Filtres

| Filtre | Paramètre | Comportement |
|---|---|---|
| Nom | `productName` | Envoyé 300 ms après la dernière frappe (*debounce*) |
| Catégorie | `categoryId` | Liste déroulante, « All categories » par défaut |
| Prix minimum | `minPrice` | Envoyé à chaque saisie |
| Prix maximum | `maxPrice` | Envoyé à chaque saisie |

Tout changement de filtre revient à la première page. Les valeurs vides (et un prix égal à 0) ne sont pas
envoyées.

## Le conflit 409

Si le produit a été modifié par quelqu'un d'autre entre-temps :

1. le dialogue reste ouvert avec un message ;
2. un bouton **Reload** recharge la dernière version ;
3. le formulaire est réinitialisé avec ces valeurs, et l'on peut enregistrer de nouveau.

## Fichiers

```text
features/products/
├── api/       products.service.ts, useProducts.ts, useProductMutations.ts
├── dialogs/   ProductFormDialog.tsx
├── pages/     ProductsPage.tsx, ProductDetailPage.tsx
└── types/     index.ts
```

## Validation

| Champ | Règle |
|---|---|
| `product_name` | Obligatoire |
| `unit_price` | Nombre strictement positif |
| `category_id` | Obligatoire |
| `description` | Facultative, non envoyée si vide |

## Particularités

- Les images sont triées : la principale d'abord, puis selon `display_order`. Aucun envoi d'image n'est prévu.
- Le prix est affiché avec `formatMoney`.
- Le nom de la catégorie vient de la réponse du produit (`category_name`), sans requête supplémentaire.

## Tests

Paramètres de filtre, omission des valeurs vides, validation, conflit 409 et états des pages.
