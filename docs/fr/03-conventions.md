# Conventions

[⬅ Sommaire](01-overview.md)

## Code

- **TypeScript strict** : pas de `any`, pas d'assertion non nulle (`!`) pour faire taire le compilateur.
- **JSDoc** sur chaque fonction et hook exporté : une phrase sur le *pourquoi*, puis `@param` et `@returns`, 5 lignes au maximum.
- **Commentaires en ligne** d'une seule ligne, pour expliquer une notion ou un comportement non évident.
- **Composants** : ils passent par les services, jamais par Axios directement.
- **Services** : aucune logique d'interface (ni toast ni navigation).
- **Formulaires** : `<Dialog>` shadcn, React Hook Form et un schéma Zod.
- **Modèles** : identiques au JSON de l'API, `snake_case` compris.
- **Textes visibles** (libellés, messages de validation) : en anglais.
- **Imports** : l'alias `@/` désigne `src/`.

## Bons et mauvais exemples

Un composant ne parle pas à Axios :

```ts
// à éviter, dans un composant
const res = await api.get('/categories')

// à faire : passer par le hook, qui utilise le service
const { data } = useCategories(params)
```

Un service ne touche pas à l'interface :

```ts
// à éviter, dans un service
toast.success('Category created')

// à faire : réagir dans la page ou le dialogue
createMutation.mutate(values, { onSuccess: handleClose })
```

Un commentaire explique le pourquoi :

```ts
// à éviter : répète le code
// appelle resetPage
resetPage()

// à faire : donne la raison
// un nouveau filtre peut avoir moins de pages que la page courante
resetPage()
```

## Nommage

| Élément | Convention | Exemple |
|---|---|---|
| Composant, page | `PascalCase` | `CategoryFormDialog.tsx` |
| Hook | `use` + `PascalCase` | `useCategories.ts` |
| Service | `<nom>.service.ts` | `categories.service.ts` |
| Clés de cache | `<nom>Keys` | `categoriesKeys` |
| Champs JSON | `snake_case` | `category_name` |
| Test | à côté du fichier, suffixe `.test` | `jwt.test.ts` |

## Exemple : ajouter une fonctionnalité

1. Écrire les types dans `features/<nom>/types/`, d'après le contrat.
2. Écrire le service dans `api/<nom>.service.ts` et retourner `res.data.data`.
3. Déclarer les clés de cache et les hooks de lecture dans `api/use<Nom>.ts`.
4. Écrire les mutations dans `api/use<Nom>Mutations.ts`, avec invalidation.
5. Construire les pages et dialogues.
6. Ajouter la route dans `app/router.tsx`.
7. Écrire les tests à côté de chaque fichier.

## Commits

Format [Conventional Commits](https://www.conventionalcommits.org/) : `<type>(<scope>): <résumé>`.

| Règle | Détail |
|---|---|
| Un fichier par commit | Seule exception : un fichier et son test |
| Une dépendance par commit | Chaque `npm install <paquet>` |
| Corps obligatoire | 2 à 3 paragraphes expliquant le pourquoi |
| Langue | Anglais, sans tiret cadratin |

**Types** : `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `style`.

**Scopes** : `auth`, `layout`, `shared`, `app`, `config`, `deps`, `contract`, `http`, ou le nom d'une fonctionnalité.

Les fusions dans `develop` gardent le message simple `Merge 'feature/x' into develop`.
