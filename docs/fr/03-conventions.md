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
