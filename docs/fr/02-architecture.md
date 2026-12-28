# Architecture

[⬅ Sommaire](01-overview.md)

Le projet suit l'organisation [Bulletproof React](https://github.com/alan2207/bulletproof-react) :
le code est rangé **par fonctionnalité**, et le code partagé reste à part.

## Arborescence

```text
src/
├── app/            Racine (providers) et routeur
├── components/
│   ├── auth/       ProtectedRoute, RoleRoute, HasRole, HasPermission
│   ├── layout/     Shell (barre latérale et supérieure), NotFound
│   └── ui/         Primitives shadcn/ui et composants partagés
├── features/<nom>/
│   ├── api/        Service Axios + hooks TanStack Query
│   ├── pages/      Une page par route
│   ├── dialogs/    Formulaires de création et de modification
│   └── types/      Modèles JSON de l'API
├── hooks/          useAuth, useHasRole, useHasPermission, usePagination
├── lib/            axios, errorMapper, jwt, queryClient, toast, utils
├── stores/         auth.store (Zustand)
├── types/          Types partagés (ApiResponse, PageResponse, AppError…)
└── test/           Initialisation des tests
```

## Flux d'une requête

```mermaid
flowchart LR
  Page --> Hook[Hook TanStack Query] --> Service --> Axios --> API[Backend]
  API -- erreur --> Intercepteur --> AppError --> Page
```

| Couche | Responsabilité | Ne fait jamais |
|---|---|---|
| Page / dialogue | Affichage et interactions | Appeler Axios |
| Hook (`use<Nom>.ts`) | Cache, chargement, invalidation | Construire une URL |
| Service (`<nom>.service.ts`) | Appel HTTP typé, déballage de la réponse | Afficher un toast, naviguer |
| `lib/axios.ts` | Jeton, traduction des erreurs | Contenir de la logique métier |

> Exception à connaître : les pages d'authentification et de profil appellent directement
> `useMutation` avec une fonction de service, sans hook intermédiaire.

## Enveloppe des réponses

Le backend répond toujours `{ success, message, data, timestamp }`. Les services renvoient
`res.data.data`, si bien que les composants ne voient jamais l'enveloppe.

Les listes paginées sont des `PageResponse<T>` : `{ content, page, size, totalElements, totalPages }`,
avec `page` commençant à **0**. Les noms JSON restent en `snake_case`, sans couche de conversion.

## Deux instances Axios

| Instance | Jeton | Sur réponse 401 | Utilisée pour |
|---|---|---|---|
| `api` | `Authorization: Bearer` | Efface la session et redirige vers `/login?returnUrl=…` | Tout ce qui exige une connexion |
| `publicApi` | aucun | Rien de particulier | Connexion, inscription, mot de passe, lecture du catalogue |

## Gestion de l'état

| Type d'état | Outil | Exemple |
|---|---|---|
| Données du serveur | TanStack Query | Liste des produits |
| Session | Zustand (`auth.store.ts`) | Jeton, rôles, utilisateur courant |
| État d'écran | `useState` | Dialogue ouvert, filtre saisi |
| Pagination | `usePagination` | Page, taille, tri |

### Clés de cache

Chaque fonctionnalité déclare ses clés à un seul endroit (`categoriesKeys`, `productsKeys`…) :

```ts
['products']                        // tout ce qui concerne les produits
['products', 'list', { page, size }] // une page de la liste
['products', 'detail', 12]           // un produit
```

Après une mutation, `invalidateQueries` sur la clé racine rafraîchit les listes et les détails concernés.

## Routage

Le routeur est défini dans [`src/app/router.tsx`](../../src/app/router.tsx). Chaque page est chargée à
la demande avec `React.lazy`, ce qui réduit le premier téléchargement.

```text
/login, /register, /activate-account, /forgot-password, /reset-password   (hors Shell)
Shell
├── /categories, /categories/:id, /products, /products/:id               (public)
└── ProtectedRoute
    ├── /, /profile, /customers, /customers/:id, /orders, /orders/:id     (connecté)
    └── RoleRoute ADMIN
        └── /users, /roles, /permissions
*  → page 404
```

## Droits d'accès

Les rôles et permissions viennent des **claims du JWT**, décodés par `src/lib/jwt.ts`.
La signature n'est pas vérifiée côté navigateur : le backend reste l'unique autorité. Masquer un bouton
améliore l'interface, mais ne protège rien à lui seul.

| Primitive | Usage |
|---|---|
| `<ProtectedRoute>` | Exige une session |
| `<RoleRoute role="ADMIN">` | Exige un rôle, sinon retour à `/` |
| `<HasRole role="ADMIN">` | Affiche un élément selon le rôle |
| `<HasPermission permission="PRODUCT:WRITE">` | Affiche un élément selon la permission (disponible, pas encore utilisée) |

## Gestion des erreurs

`errorMapper.ts` transforme toute erreur HTTP en `AppError { kind, status, message, fieldErrors? }`.

| HTTP | `kind` | Réaction habituelle |
|---|---|---|
| 400 | `VALIDATION` | `fieldErrors` placées sur les champs |
| 401 | `UNAUTHENTICATED` | Déconnexion, ou message sur le formulaire de connexion |
| 403 | `FORBIDDEN` | Toast |
| 404 | `NOT_FOUND` | État « introuvable » |
| 409 | `CONFLICT` | Dialogue maintenu ouvert, bouton **Reload** |
| 422 | `BUSINESS_RULE` | Message du backend affiché près de l'action |
| autres (5xx) | `SERVER` | Message et nouvel essai |
| aucune réponse | `NETWORK` | « Unable to connect » et nouvel essai |

Les pages de liste et de détail gèrent les états **chargement**, **erreur avec nouvel essai** et **vide**.
