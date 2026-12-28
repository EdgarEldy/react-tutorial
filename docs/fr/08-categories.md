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

## Extrait commenté : un dialogue, deux modes

```ts
const isEditMode = category !== null

useEffect(() => {
  form.reset({ category_name: category?.category_name ?? '' })
}, [category, form])
```

`form.reset` recharge le formulaire chaque fois que la catégorie choisie change.

## Ce que l'on apprend

- La différence entre `null` (créer), un objet (modifier) et `undefined` (dialogue fermé) dans la page.
- Le paramètre `enabled` pour ne pas lancer une requête avec un identifiant invalide.
- L'invalidation de la clé racine `['categories']`.

## Essayer

1. En tant qu'administrateur, créez « Books » : la liste se met à jour sans rechargement.
2. Essayez un nom composé seulement d'espaces : la validation refuse.
3. Supprimez une catégorie contenant des produits : un toast affiche le refus.
4. Ouvrez `/categories/abc` : la page « Category not found » s'affiche.

## Tests

| Fichier de test | Cas |
|---|---|
| `categories.service.test.ts` | 8 |
| `useCategories.test.tsx` | 5 |
| `useCategoryMutations.test.tsx` | 5 |
| `CategoryFormDialog.test.tsx` | 7 |
| `CategoriesPage.test.tsx` | 7 |
| `CategoryDetailPage.test.tsx` | 7 |
