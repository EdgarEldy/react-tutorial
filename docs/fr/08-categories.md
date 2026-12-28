# Branche `feature/categories`

[⬅ rbac](07-rbac.md) · [Sommaire](01-overview.md) · [products ➡](09-products.md)

**Objectif** : première fonctionnalité métier complète. Elle sert de modèle aux suivantes.

**Dépend de** : `feature/core-architecture`.

## Écrans

| Route | Contenu | Accès |
|---|---|---|
| `/categories` | Nom, nombre de produits, date de création, pagination par 10 | Public |
| `/categories/:id` | Informations et tableau des produits de la catégorie | Public |

## Opérations

| Opération | Point d'accès | Accès |
|---|---|---|
| Lister | `GET /categories` | Public |
| Consulter | `GET /categories/{id}` | Public |
| Créer | `POST /categories` | `ADMIN` |
| Modifier | `PUT /categories/{id}` | `ADMIN` |
| Supprimer | `DELETE /categories/{id}` | `ADMIN` |

## Détails de fonctionnement

- La liste de l'API renvoie un tableau `products` vide ; il n'est rempli que dans le détail. La colonne « Products » de la liste en dépend donc.
- Un seul dialogue, `CategoryFormDialog`, sert à créer et à modifier : la propriété `category` vaut `null` en création.
- Une suppression refusée (422, la catégorie contient des produits) affiche le message dans un toast ; la ligne reste.
- Un identifiant non numérique dans l'URL affiche « Category not found » sans appeler l'API.
- `useAllCategories` (jusqu'à 1000 éléments, cache de 5 minutes) est réutilisé par les produits et le tableau de bord.

## Fichiers

```text
features/categories/
├── api/       categories.service.ts, useCategories.ts, useCategoryMutations.ts
├── dialogs/   CategoryFormDialog.tsx
├── pages/     CategoriesPage.tsx, CategoryDetailPage.tsx
└── types/     index.ts
```

## Validation

`category_name` : obligatoire, les espaces aux extrémités sont retirés.

## Notions abordées

`useQuery` avec clé de cache, `enabled`, `useMutation` avec invalidation, les trois états d'une page et le
masquage conditionnel avec `<HasRole>`.

## Tests

Service, hooks, mutations, les deux pages et le dialogue.
