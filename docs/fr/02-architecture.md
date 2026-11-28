# Architecture

```text
Page -> composable TanStack Query -> service -> Axios -> API
```

- `src/app/router.tsx` contient les routes lazy et le shell
- `src/features/<feature>/types` contient les modeles JSON
- `src/features/<feature>/api` contient les services et hooks
- `src/features/<feature>/pages` contient les vues
- `src/features/<feature>/dialogs` contient les formulaires
- `src/lib/axios.ts` expose `api` et `publicApi`
- `src/stores/auth.store.ts` contient l'etat JWT Pinia non equivalente, ici Zustand
- `contracts/` est la source de verite API
