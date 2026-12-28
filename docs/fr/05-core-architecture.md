# Branche `feature/core-architecture`

[⬅ Sommaire](01-overview.md) · [Branche suivante : auth ➡](06-auth.md)

**Objectif** : poser le socle sur lequel toutes les fonctionnalités s'appuient. Aucune page métier n'est
terminée ici ; elles sont d'abord de simples ébauches (*stubs*) pour que le routeur compile.

**Dépend de** : le squelette initial (Vite, React, TypeScript, contrat d'API).

## Ce que la branche apporte

| Thème | Contenu |
|---|---|
| Configuration | TypeScript strict, Tailwind 4, shadcn/ui, alias `@/`, proxy `/api/v1` |
| HTTP | Instances `api` et `publicApi`, intercepteurs, `errorMapper` |
| Données | Client TanStack Query et gestion globale des erreurs de mutation |
| Session | Décodage du JWT, store Zustand, `useAuth` |
| Droits | `ProtectedRoute`, `RoleRoute`, `HasRole`, `HasPermission` et leurs hooks |
| Mise en page | `Shell`, page 404, thème clair et sombre |
| Composants partagés | `PageHeader`, `EmptyState`, `ErrorBanner`, `LoadingSpinner`, `ConfirmDialog`, `Button`, `Dialog` |
| Outillage | Vitest, Testing Library, MSW, CI, Docker |

## Fichiers clés

| Fichier | Rôle |
|---|---|
| `src/main.tsx` | Monte React dans `#root` en mode strict |
| `src/app/index.tsx` | Fournisseurs (Query, toasts), restauration de la session |
| `src/app/router.tsx` | Table des routes |
| `src/lib/axios.ts` | Ajout du jeton, redirection sur 401 |
| `src/lib/errorMapper.ts` | Statut HTTP vers `AppError` |
| `src/lib/jwt.ts` | `decodeJwt`, `isTokenValid` (marge de 60 secondes) |
| `src/lib/utils.ts` | `cn()` et `formatMoney()` (euros, format `en-US`) |
| `src/hooks/usePagination.ts` | Page, taille et tri ; changer la taille ou le tri revient à la page 0 |

## Notions abordées

### Le `Shell`

C'est le cadre commun : barre latérale (le menu **Admin** n'apparaît que pour `ADMIN`), barre supérieure
avec le titre de la page, bascule de thème (mémorisée dans `localStorage`, clé `theme`) et menu
utilisateur. L'icône de notifications est décorative.

### La restauration de session

Au démarrage, `App` lit le jeton dans `localStorage` (clé `token`). S'il est absent, rien ne se passe ;
s'il est invalide ou expiré, il est effacé ; sinon le store est reconstruit avec `setToken`. Cette restauration arrive trop tard pour les pages protégées : voir les [limites connues](14-known-limitations.md).

### La gestion globale des mutations

Les erreurs `FORBIDDEN`, `SERVER` et `NETWORK` déclenchent un toast. Les erreurs `CONFLICT` et
`BUSINESS_RULE` sont traitées là où l'action a eu lieu.

## Tests

`errorMapper`, `jwt`, intercepteurs Axios, puis les gardes et hooks de droits.

## À retenir

Une bonne fondation centralise trois choses que l'on ne veut pas répéter : **l'authentification**,
**la traduction des erreurs** et **la mise en page**.
