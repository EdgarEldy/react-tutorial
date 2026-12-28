# Architecture

[⬅ Sommaire](01-overview.md) · [Conventions ➡](03-conventions.md)

Ce document explique **comment le projet est organisé et pourquoi**. Il se lit de haut en bas : de la vue
globale jusqu'au parcours d'une requête, puis à l'ajout d'une fonctionnalité.

- [1. Vue globale](#1-vue-globale)
- [2. Organisation du code](#2-organisation-du-code)
- [3. Règles de dépendance](#3-règles-de-dépendance)
- [4. Démarrage de l'application](#4-démarrage-de-lapplication)
- [5. Les couches d'une fonctionnalité](#5-les-couches-dune-fonctionnalité)
- [6. La couche HTTP](#6-la-couche-http)
- [7. Gestion de l'état et cache](#7-gestion-de-létat-et-cache)
- [8. Session et droits](#8-session-et-droits)
- [9. Routage](#9-routage)
- [10. Formulaires](#10-formulaires)
- [11. Gestion des erreurs](#11-gestion-des-erreurs)
- [12. Interface et thème](#12-interface-et-thème)
- [13. Décisions d'architecture](#13-décisions-darchitecture)

## 1. Vue globale

L'application est une **SPA** (*Single Page Application*) : le navigateur charge une seule page HTML, puis
React change le contenu sans rechargement. Elle ne contient aucune donnée métier : tout vient de l'API.

```mermaid
flowchart LR
  subgraph Navigateur
    UI[Application React]
    LS[(localStorage<br/>token, theme)]
    UI <--> LS
  end
  UI -- "/api/v1" --> P["Proxy<br/>Vite en développement<br/>nginx en production"]
  P --> API["API Spring Boot<br/>port 8080"]
  API --> DB[(Base de données)]
```

Le proxy permet au navigateur de ne parler qu'à une seule origine : pas de CORS, pas d'adresse de serveur
écrite dans le code. La base de données appartient au backend et n'est pas décrite ici.

## 2. Organisation du code

Le projet s'inspire de [Bulletproof React](https://github.com/alan2207/bulletproof-react) : on range **par
fonctionnalité** (*feature*) et non par type de fichier. Tout ce qui concerne les produits se trouve au même
endroit.

```text
src/
├── main.tsx        Point d'entrée : monte React dans #root
├── index.css       Tailwind et variables du thème
├── app/            index.tsx (providers, session) et router.tsx
├── features/       Une fonctionnalité métier par dossier
│   ├── auth/       categories/  products/  customers/  orders/
│   └── users/      roles/       permissions/  dashboard/
├── components/
│   ├── auth/       Gardes de routes et rendu conditionnel
│   ├── layout/     Shell et page 404
│   └── ui/         Primitives shadcn/ui et composants partagés
├── hooks/          Hooks transverses (droits, pagination)
├── lib/            Outils techniques (HTTP, erreurs, JWT, cache)
├── stores/         État client global (session)
├── types/          Types communs à toute l'application
└── test/           Initialisation des tests
```

Anatomie d'une fonctionnalité :

```text
features/categories/
├── types/index.ts                 Forme des données (miroir du JSON de l'API)
├── api/categories.service.ts      Appels HTTP
├── api/useCategories.ts           Clés de cache et lectures
├── api/useCategoryMutations.ts    Créations, modifications, suppressions
├── dialogs/CategoryFormDialog.tsx Formulaire
└── pages/                         Liste et détail, une page par route
```

Un dossier n'existe que s'il sert : `dashboard/` n'a qu'une page, `auth/` n'a pas de dialogue séparé.

## 3. Règles de dépendance

Les imports vont **dans un seul sens** : du plus spécifique vers le plus générique.

```mermaid
flowchart TD
  app["app/<br/>assemble tout"] --> features["features/<br/>métier"]
  app --> components["components/"]
  features --> components
  features --> hooks["hooks/"]
  components --> hooks
  features --> lib["lib/"]
  hooks --> stores["stores/"]
  lib --> stores
  lib --> types["types/"]
  stores --> types
```

Le code partagé (`components/`, `hooks/`, `lib/`, `stores/`, `types/`) n'importe **jamais** une
fonctionnalité. On peut donc supprimer une fonctionnalité sans casser le socle.

Entre fonctionnalités, quelques réutilisations existent. Elles passent par les **hooks ou les types**,
jamais par les pages :

| Consommateur | Réutilise | Pourquoi |
|---|---|---|
| `products` | `useAllCategories` | Filtre et liste déroulante de catégorie |
| `orders` | `useCustomers`, `useProducts` | Filtres et formulaire de commande |
| `users` | `useAllRoles`, types de `auth` | Attribution des rôles |
| `roles` | `useAllPermissions` | Attribution des permissions |
| `dashboard` | hooks de `categories`, `products`, `customers`, `orders` | Indicateurs |

Ces règles sont des conventions : aucun outil ne les vérifie automatiquement.

## 4. Démarrage de l'application

```mermaid
flowchart TD
  H[index.html] --> M["main.tsx<br/>createRoot + StrictMode"]
  M --> A["App<br/>app/index.tsx"]
  A --> Q[QueryClientProvider<br/>cache serveur]
  Q --> S["Suspense<br/>attente des pages chargées à la demande"]
  S --> R[RouterProvider]
  Q --> T[Toaster<br/>notifications]
  R --> Sh[Shell + page courante]
```

`App` restaure aussi la session à partir du jeton enregistré, dans un `useEffect`.

> **Attention** : un `useEffect` s'exécute **après** le premier rendu. Au rechargement, le store est encore
> vide quand `ProtectedRoute` s'affiche : une page protégée renvoie donc vers `/login`, même avec un jeton
> valide. Voir les [limites connues](14-known-limitations.md).

## 5. Les couches d'une fonctionnalité

```mermaid
flowchart LR
  Page["Page / dialogue"] --> Hook["Hook TanStack Query"] --> Service --> Axios["Instance Axios"] --> API
```

| Couche | Responsabilité | Ne fait jamais |
|---|---|---|
| Types | Décrire le JSON | Contenir de la logique |
| Service | Appeler l'API, déballer la réponse | Toast, navigation, cache |
| Hook | Cache, chargement, invalidation | Construire une URL |
| Page / dialogue | Afficher, réagir aux actions | Appeler Axios |

### Suivons les catégories

**Le service** connaît l'URL et retire l'enveloppe :

```ts
export async function getCategory(id: number): Promise<CategoryResponse> {
  const res = await publicApi.get<ApiResponse<CategoryResponse>>(`/categories/${id}`)
  return res.data.data
}
```

**Le hook de lecture** associe une clé de cache à cet appel :

```ts
export function useCategories(params: { page: number; size: number; sort?: string }) {
  return useQuery({
    queryKey: categoriesKeys.list(params),
    queryFn: () => getCategories(params),
  })
}
```

**La mutation** écrit, puis déclare le cache périmé :

```ts
return useMutation({
  mutationFn: (body: CategoryRequest) => createCategory(body),
  onSuccess: () => {
    void queryClient.invalidateQueries({ queryKey: categoriesKeys.all })
  },
})
```

**La page** ne voit que des états :

```tsx
const { data, isLoading, isError, error, refetch } = useCategories(params)
```

### Exceptions au modèle

| Endroit | Écart |
|---|---|
| Pages d'authentification et de profil | `useMutation` écrit dans la page, sans fichier de hooks |
| `Shell` | La déconnexion appelle `api.post('/auth/logout')` directement, sans passer par `auth.service` |

## 6. La couche HTTP

Tout le réseau passe par [`src/lib/axios.ts`](../../src/lib/axios.ts).

| Instance | Jeton | Sur réponse 401 | Utilisée pour |
|---|---|---|---|
| `api` | `Authorization: Bearer` | Efface la session, redirige vers `/login?returnUrl=…` | Tout ce qui exige une connexion |
| `publicApi` | aucun | Transmet seulement l'erreur | Connexion, inscription, mot de passe, lecture du catalogue |

Avoir deux instances évite qu'un mauvais mot de passe (401 à la connexion) déclenche une redirection.

```mermaid
sequenceDiagram
  participant P as Page
  participant S as Service
  participant I as Intercepteurs
  participant B as Backend
  P->>S: getById(12)
  S->>I: api.get('/customers/12')
  I->>B: requête + Bearer
  alt succès
    B-->>S: success, message, data, timestamp
    S-->>P: data seulement
  else erreur
    B-->>I: statut HTTP + détail
    I-->>P: AppError
    Note over I: si 401, déconnexion et redirection
  end
```

### Formats de réponse

```ts
interface ApiResponse<T> { success: boolean; message: string; data: T; timestamp: string }

interface PageResponse<T> {
  content: T[]; page: number; size: number; totalElements: number; totalPages: number
}
```

`page` commence à **0**. Les noms JSON restent en `snake_case` : aucune couche de conversion, ce qui permet
de comparer directement le code au contrat.

Les services omettent les filtres vides avant d'envoyer la requête.

## 7. Gestion de l'état et cache

La règle : **chaque donnée a un seul propriétaire**.

| Type d'état | Propriétaire | Exemple | Durée de vie |
|---|---|---|---|
| Données du serveur | TanStack Query | Liste des produits | Cache en mémoire |
| Session | Zustand `auth.store` | Jeton, rôles, utilisateur | Onglet, jeton conservé dans `localStorage` |
| Écran | `useState` | Dialogue ouvert, filtre saisi | Le temps du composant |
| Formulaire | React Hook Form | Valeurs et erreurs | Le temps du dialogue |
| Pagination | `usePagination` | Page, taille, tri | Le temps de la page |
| Préférence | `localStorage` | Thème | Persistant |

On ne recopie pas les données du serveur dans Zustand : elles deviendraient vite fausses.

### Clés de cache

```ts
['products']                          // racine : tout ce qui concerne les produits
['products', 'list', { page, size }]  // une page filtrée
['products', 'detail', 12]            // un produit
```

Invalider `['products']` rafraîchit toutes les clés qui commencent ainsi. Changer un filtre change la clé,
donc déclenche une nouvelle requête.

| Réglage | Où | Effet voulu |
|---|---|---|
| `staleTime: 60_000`, `retry: 1` | `lib/queryClient.ts` | Données fraîches une minute, un seul nouvel essai |
| `staleTime` de 5 minutes | `useAllCategories`, `useAllRoles`, `useAllPermissions` | Listes de référence rarement modifiées |
| `onError` des mutations | `app/index.tsx` | Toast pour 403, 5xx et panne réseau |

> Les réglages de la première ligne ne s'appliquent pas aujourd'hui : `setDefaultOptions` les écrase
> (voir les [limites connues](14-known-limitations.md)).

## 8. Session et droits

### Cycle de vie

```mermaid
stateDiagram-v2
  [*] --> Anonyme
  Anonyme --> Connecte: connexion puis setToken
  Connecte --> Anonyme: déconnexion
  Connecte --> Anonyme: réponse 401
  Connecte --> Anonyme: rechargement de la page (défaut actuel)
```

### Le jeton

`setToken` enregistre le jeton dans `localStorage`, puis `decodeJwt` en lit le contenu :

```ts
interface JwtClaims {
  sub: string          // nom d'utilisateur
  roles: string[]      // ['ADMIN']
  permissions: string[] // ['PRODUCT:READ']
  exp: number          // expiration, en secondes
  jti: string          // identifiant du jeton
}
```

Les droits viennent du jeton. Le profil (`currentUser`) vient de `GET /auth/me`, appelé après la connexion.

Le navigateur **ne vérifie pas la signature**. Masquer un bouton améliore l'interface mais ne protège rien :
c'est le backend qui autorise ou refuse.

### Trois niveaux de protection

| Niveau | Outil | Exemple |
|---|---|---|
| Route réservée aux connectés | `<ProtectedRoute>` | `/customers` |
| Route réservée à un rôle | `<RoleRoute role="ADMIN">` | `/users` |
| Élément d'écran | `<HasRole>`, `<HasPermission>` | Bouton « Create product » |

`<HasPermission>` est disponible mais aucun écran ne l'utilise encore.

## 9. Routage

[`src/app/router.tsx`](../../src/app/router.tsx) utilise `createBrowserRouter`. Des **routes sans chemin**
servent d'enveloppes : elles affichent `<Outlet />` si la condition est remplie.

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

Chaque page est chargée avec `React.lazy` : son code n'est téléchargé qu'à la première visite.
`Suspense` affiche un indicateur pendant ce temps.

## 10. Formulaires

```mermaid
flowchart LR
  Saisie --> Zod{"Schéma Zod valide ?"}
  Zod -- non --> Champ[Message sous le champ]
  Zod -- oui --> M[Mutation]
  M -- succès --> F[Invalidation et fermeture]
  M -- "400 avec fieldErrors" --> Champ
  M -- autre erreur --> Racine[Message dans le formulaire]
```

Les types TypeScript sont déduits du schéma (`z.infer`), ce qui évite de les écrire deux fois. La
validation du navigateur ne remplace pas celle du backend.

## 11. Gestion des erreurs

`errorMapper.ts` transforme toute erreur en `AppError { kind, status, message, fieldErrors? }`. Le reste de
l'application ne manipule que ce type.

| HTTP | `kind` | Réaction habituelle |
|---|---|---|
| 400 | `VALIDATION` | `fieldErrors` placées sur les champs |
| 401 | `UNAUTHENTICATED` | Déconnexion, ou message sur le formulaire de connexion |
| 403 | `FORBIDDEN` | Toast |
| 404 | `NOT_FOUND` | État « introuvable » |
| 409 | `CONFLICT` | Dialogue maintenu ouvert, bouton **Reload** |
| 422 | `BUSINESS_RULE` | Message du backend près de l'action |
| autres | `SERVER` | Message et nouvel essai |
| aucune réponse | `NETWORK` | « Unable to connect » et nouvel essai |

Le message affiché est d'abord celui du backend (`message`, puis `detail`), avec un texte de secours.

Les pages de données gèrent trois états : **chargement** (`LoadingSpinner`), **erreur avec nouvel essai**
(`ErrorBanner`) et **vide** (`EmptyState`).

## 12. Interface et thème

| Élément | Rôle |
|---|---|
| `components/ui/` | Code shadcn/ui copié dans le projet, donc modifiable |
| Radix UI | Accessibilité : focus, clavier, attributs ARIA |
| Tailwind CSS 4 | Classes utilitaires ; couleurs déclarées en variables dans `index.css` |
| `cn()` | Combine des classes et résout les conflits |
| `Shell` | Barre latérale, barre supérieure, menu utilisateur, zone de contenu |

Le thème sombre ajoute la classe `dark` sur `<html>`, ce qui change la valeur des variables de couleur.

## 13. Décisions d'architecture

| Décision | Avantage | Contrepartie |
|---|---|---|
| Rangement par fonctionnalité | Tout est regroupé, les branches restent lisibles | Quelques types dupliqués entre `customers` et `orders` |
| TanStack Query pour les données serveur | Cache et états gérés | Il faut penser à l'invalidation |
| Zustand pour la session seulement | Très peu de code, lisible hors de React (intercepteurs) | Pas adapté aux données serveur |
| Deux instances Axios | Comportement explicite selon le besoin | Choisir la bonne à chaque appel |
| Jeton dans `localStorage` | Simple à comprendre | Lisible par tout script de la page |
| Aucun générateur de code | Chaque couche s'apprend à la main | Les types doivent suivre le contrat |
| Contrat d'API comme seule référence | Front et back découplés | Le contrat doit rester à jour |

---

Pour ajouter une fonctionnalité pas à pas, voir [Conventions](03-conventions.md).
