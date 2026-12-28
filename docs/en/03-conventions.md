# Conventions

[⬅ Table of contents](01-overview.md)

## Code

- **Strict TypeScript**: no `any`, no non-null assertion (`!`) to silence the compiler.
- **JSDoc** on every exported function and hook: one sentence on *why*, then `@param` and `@returns`, 5 lines at most.
- **Inline comments** on a single line, explaining a concept or non-obvious behaviour.
- **Components** go through services, never Axios directly.
- **Services** hold no interface logic (no toast, no navigation).
- **Forms**: shadcn `<Dialog>`, React Hook Form and a Zod schema.
- **Models** mirror the API JSON, `snake_case` included.
- **Visible text** (labels, validation messages) is in English.
- **Imports**: the `@/` alias points to `src/`.

## Example: adding a feature

1. Write the types in `features/<name>/types/` from the contract.
2. Write the service in `api/<name>.service.ts` and return `res.data.data`.
3. Declare cache keys and read hooks in `api/use<Name>.ts`.
4. Write mutations in `api/use<Name>Mutations.ts`, with invalidation.
5. Build the pages and dialogs.
6. Add the route in `app/router.tsx`.
7. Write tests next to each file.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <summary>`.

| Rule | Detail |
|---|---|
| One file per commit | Only exception: a file and its test |
| One dependency per commit | Each `npm install <pkg>` |
| Body required | 2 to 3 paragraphs explaining why |
| Language | English, no em dashes |

**Types**: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `style`.

**Scopes**: `auth`, `layout`, `shared`, `app`, `config`, `deps`, `contract`, `http`, or a feature name.

Merges into `develop` keep the plain message `Merge 'feature/x' into develop`.
