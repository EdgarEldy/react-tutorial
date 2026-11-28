# Architecture

```text
Page -> TanStack Query hook -> service -> Axios -> API
```

- `src/app/router.tsx` contains lazy routes and the shell
- `src/features/<feature>/types` contains API models
- `src/features/<feature>/api` contains services and hooks
- `src/features/<feature>/pages` contains routed views
- `src/features/<feature>/dialogs` contains create and edit forms
- `src/lib/axios.ts` exposes `api` and `publicApi`
- `src/stores/auth.store.ts` contains the Zustand auth state
- `contracts/` is the API source of truth
