# Dépendances

[⬅ Sommaire](01-overview.md)

Les versions sont celles déclarées dans [`package.json`](../../package.json). Le symbole `^` autorise les
mises à jour mineures, `~` seulement les correctifs.

## Dépendances d'exécution

Elles font partie de l'application livrée au navigateur.

### Socle

| Paquet | Version | Rôle | Où la voir | Branche |
|---|---|---|---|---|
| `react` | ^19.3.1 | Bibliothèque d'interface : composants et hooks | Partout | initiale |
| `react-dom` | ^19.3.1 | Rendu de React dans le DOM (`createRoot`) | `src/main.tsx` | initiale |
| `react-router-dom` | ^7.18.7 | Routes, navigation, paramètres d'URL, chargement différé | `src/app/router.tsx` | core |

### Données et état

| Paquet | Version | Rôle | Où la voir | Branche |
|---|---|---|---|---|
| `axios` | ^1.21.1 | Client HTTP avec intercepteurs (jeton, erreurs) | `src/lib/axios.ts` | core |
| `@tanstack/react-query` | ^5.108.4 | Cache des données serveur, états de chargement, invalidation | `features/*/api/` | core |
| `zustand` | ^5.1.0 | Petit store global pour la session | `src/stores/auth.store.ts` | core |

### Formulaires

| Paquet | Version | Rôle | Où la voir | Branche |
|---|---|---|---|---|
| `react-hook-form` | ^7.92.0 | État des formulaires avec peu de rendus | Pages d'auth, dialogues | auth |
| `zod` | ^4.6.7 | Schémas de validation, d'où l'on déduit les types TypeScript | Idem | auth |
| `@hookform/resolvers` | ^7.0.9 | Pont entre React Hook Form et Zod (`zodResolver`) | Idem | auth |

### Composants d'interface

[shadcn/ui](https://ui.shadcn.com/) n'est pas un paquet : son code est **copié** dans `src/components/ui/`
et s'appuie sur les bibliothèques suivantes.

| Paquet | Version | Rôle | Branche |
|---|---|---|---|
| `@radix-ui/react-dialog` | ^1.3.1 | Fenêtres modales accessibles (focus, touche Échap) | core |
| `@radix-ui/react-dropdown-menu` | ^2.2.1 | Menus « kebab » des lignes de tableau | rbac |
| `@radix-ui/react-select` | ^2.4.1 | Listes déroulantes accessibles | core |
| `@radix-ui/react-label` | ^2.1.17 | Libellés reliés à leurs champs | core |
| `@radix-ui/react-separator` | ^1.2.0 | Séparateur visuel | core |
| `@radix-ui/react-slot` | ^1.5.0 | Propriété `asChild` : un bouton qui devient un lien | core |
| `@radix-ui/react-tooltip` | ^1.4.1 | Infobulles (installé, **pas encore utilisé**) | core |

### Style et retours visuels

| Paquet | Version | Rôle | Branche |
|---|---|---|---|
| `tailwindcss` | ^4.3.5 | CSS utilitaire ; le thème est défini dans `src/index.css` | core |
| `@tailwindcss/vite` | ^4.3.5 | Intégration de Tailwind 4 dans Vite | core |
| `class-variance-authority` | ^0.7.1 | Variantes de composants (`variant`, `size`) | core |
| `clsx` | ^2.1.1 | Classes CSS conditionnelles | core |
| `tailwind-merge` | ^3.7.1 | Résout les classes Tailwind contradictoires ; combiné à `clsx` dans `cn()` | core |
| `lucide-react` | ^1.81.0 | Icônes SVG | core |
| `react-hot-toast` | ^2.6.1 | Notifications temporaires, via `src/lib/toast.ts` | core |

## Comment elles travaillent ensemble

| Besoin | Chaîne |
|---|---|
| Afficher des données | `axios` récupère, `@tanstack/react-query` met en cache, `react` affiche |
| Valider un formulaire | `zod` décrit, `@hookform/resolvers` relie, `react-hook-form` gère l'état |
| Construire un composant | Radix apporte l'accessibilité, Tailwind le style, `cva` les variantes, `cn()` la fusion |
| Tester | `vitest` exécute, `jsdom` simule le navigateur, Testing Library interagit, `msw` répond |

## Pourquoi ces choix

| Choix | Raison |
|---|---|
| TanStack Query plutôt que `useEffect` + `useState` | Cache, chargement, erreurs et rafraîchissement déjà gérés |
| Zustand plutôt qu'un Context | Peu de code, rendus ciblés, lisible hors de React |
| Axios plutôt que `fetch` | Intercepteurs et erreurs HTTP rejetées par défaut |
| shadcn/ui plutôt qu'une bibliothèque fermée | Le code est dans le projet, on peut le lire et le modifier |

## Ajouter une dépendance

```bash
npm install <paquet>        # exécution
npm install -D <paquet>     # développement
```

Un commit par dépendance, puis une ligne dans cette page.

## Dépendances de développement

Elles servent à construire et vérifier le projet, sans être livrées à l'utilisateur.

### Build et typage

| Paquet | Version | Rôle |
|---|---|---|
| `vite` | ^8.4.0 | Serveur de développement, proxy et build |
| `@vitejs/plugin-react` | ^6.3.0 | Support de React et rafraîchissement à chaud |
| `@vitejs/devtools` | ^0.8.3 | Outils d'inspection de Vite, activés en développement (`vite.config.ts`) |
| `@vitejs/devtools-vite` | ^0.8.3 | Panneau Vite de ces outils |
| `@vitejs/devtools-rolldown` | ^0.8.3 | Panneau Rolldown (le bundler de Vite) |
| `typescript` | ~6.0.3 | Vérification statique des types |
| `@types/react`, `@types/react-dom` | ^19.3.0 | Types de React |
| `@types/node` | ^26.6.6 | Types de Node.js pour les fichiers de configuration |

> La spécification mentionnait Vite 6 ; Vite 8 a été conservé (voir `.claude/decisions.md`).

### Qualité du code

| Paquet | Version | Rôle |
|---|---|---|
| `eslint` | ^10.15.0 | Analyse statique |
| `@eslint/js` | ^10.0.1 | Règles JavaScript recommandées |
| `typescript-eslint` | ^8.73.0 | Règles pour TypeScript |
| `eslint-plugin-react-hooks` | ^7.1.1 | Vérifie les règles des hooks |
| `eslint-plugin-react-refresh` | ^0.5.8 | Préserve le rechargement à chaud |
| `globals` | ^17.14.0 | Liste des variables globales du navigateur |

### Tests

| Paquet | Version | Rôle |
|---|---|---|
| `vitest` | ^5.1.2 | Lanceur de tests intégré à Vite |
| `@vitest/coverage-v8` | ^5.1.2 | Rapport de couverture |
| `jsdom` | ^31.0.1 | DOM simulé dans Node.js |
| `@testing-library/react` | ^16.3.3 | Rendu et interrogation des composants comme le ferait un utilisateur |
| `@testing-library/user-event` | ^14.6.13 | Simulation réaliste des clics et saisies |
| `@testing-library/jest-dom` | ^8.0.0 | Assertions comme `toBeInTheDocument()` |
| `msw` | ^3.0.8 | Intercepte les requêtes HTTP : aucun backend requis |
