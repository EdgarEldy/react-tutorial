# Tests et déploiement

[⬅ tableau de bord](12-dashboard.md) · [Sommaire](01-overview.md) · [Limites connues ➡](14-known-limitations.md)

## Stratégie de test

Les fichiers `*.test.ts(x)` sont placés à côté du code testé. Aucun backend n'est nécessaire : **MSW**
intercepte les requêtes.

| Niveau | Vérifie |
|---|---|
| Fonctions pures | `errorMapper`, `jwt` |
| Store | Chaque action de `auth.store` |
| Services | Méthode, URL, paramètres, corps, déballage de la réponse |
| Hooks | États et invalidation, avec `renderHook` |
| Composants | Chargement, erreur, vide, validation, droits |

La configuration est dans `vite.config.ts` (`jsdom`, variables globales) et `src/test/setup.ts`.

## Anatomie d'un test

MSW joue le rôle du backend. Cet extrait vérifie que la lecture des catégories est publique et que
l'enveloppe est retirée :

```ts
const server = setupServer()
beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

it('forwards pagination params and returns the unwrapped page', async () => {
  let authorization: string | null = null
  server.use(
    http.get('/api/v1/categories', ({ request }) => {
      authorization = request.headers.get('authorization')
      return HttpResponse.json(ok(categoriesPage()))
    }),
  )

  const result = await getCategories({ page: 1, size: 20 })

  expect(authorization).toBeNull()                       // aucun jeton envoyé
  expect(result.content[0].category_name).toBe('Electronics')
})
```

Version abrégée de `categories.service.test.ts`, où `ok` et `categoriesPage` fabriquent les réponses.

## Lancer une partie des tests

```bash
npx vitest run src/features/orders          # un dossier
npx vitest run -t "returns the unwrapped"   # par nom de test
npm run test:coverage                       # avec la couverture
```

## Intégration continue

[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) s'exécute à chaque *push* et sur les pull
requests vers `develop` et `master` :

`npm ci` → `npm run lint` → `npm test` → `npm run build`

Sur `develop`, le workflow utilise Node.js 24.

## Docker

Le [`Dockerfile`](../../Dockerfile) travaille en deux étapes :

1. une image Node compile l'application ;
2. une image nginx, bien plus légère, sert le dossier `dist/`.

[`nginx.conf`](../../nginx.conf) apporte :

- le repli `try_files … /index.html`, pour que le rechargement d'une route comme `/orders` fonctionne ;
- le proxy `/api/v1` vers `http://backend:8080` ;
- un cache d'un an pour les fichiers statiques et quelques en-têtes de sécurité.

```bash
docker-compose up --build
```

L'application est alors sur `http://localhost:3000`.

> Le service `backend` de `docker-compose.yml` est un emplacement réservé : l'image
> `spring-boot-tutorial:latest` doit d'abord être construite ou remplacée.
