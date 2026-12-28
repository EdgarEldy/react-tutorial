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
