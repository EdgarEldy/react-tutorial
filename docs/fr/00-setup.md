# Mise en place

[⬅ Sommaire](01-overview.md) · [Vue d'ensemble ➡](01-overview.md)

Ce guide permet d'installer le projet, de le lancer et de vérifier qu'il fonctionne.

## Prérequis

| Outil | Version | Pourquoi |
|---|---|---|
| Node.js | 24 recommandé, au minimum 22.22.2 | Vite, Vitest, jsdom, ESLint et MSW exigent une version récente |
| npm | fourni avec Node.js | Installation des dépendances et scripts |
| Git | récente | Récupérer le dépôt et naviguer entre les branches |
| Backend [`spring-boot-tutorial`](https://github.com/EdgarEldy/spring-boot-tutorial) | en cours d'exécution sur `http://localhost:8080` | L'application n'a pas de données propres : tout vient de l'API |
| Docker (facultatif) | récente | Lancer la version de production avec nginx |

## Installation

```bash
git clone https://github.com/EdgarEldy/react-tutorial.git
cd react-tutorial
git checkout develop
npm install
```

## Démarrer le backend

Dans le dépôt `spring-boot-tutorial` :

```bash
docker-compose up
# ou : mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

La documentation interactive de l'API (Swagger UI) est disponible sur `http://localhost:8080/swagger-ui.html`.

## Démarrer le frontend

```bash
npm run dev
```

L'application écoute sur `http://localhost:5173`.

### Le proxy de développement

Le navigateur appelle `/api/v1/...` sur le serveur Vite, qui transmet la requête à `http://localhost:8080`.
Il n'y a donc aucun problème de CORS et aucune adresse de serveur à écrire dans le code.
La configuration se trouve dans [`vite.config.ts`](../../vite.config.ts).

## Variables d'environnement

| Variable | Valeur par défaut | Rôle |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | Préfixe de toutes les requêtes HTTP (voir `src/lib/axios.ts`) |

Aucun fichier `.env` n'est nécessaire en développement.

## Scripts disponibles

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement avec rechargement à chaud |
| `npm run lint` | Analyse statique avec ESLint |
| `npm test` | Lance tous les tests une fois |
| `npm run test:watch` | Relance les tests à chaque modification |
| `npm run test:coverage` | Tests avec rapport de couverture |
| `npm run build` | Vérification des types (`tsc -b`) puis build de production |
| `npm run preview` | Sert localement le résultat du build |

## Vérifier l'installation

```bash
npm run lint
npm test
npm run build
```

> Selon la branche extraite, certains tests peuvent échouer : voir les [limites connues](14-known-limitations.md).

## Problèmes fréquents

| Symptôme | Cause probable | Solution |
|---|---|---|
| Message « Unable to connect » ou erreur 502 / 500 sur les listes | Le backend n'est pas démarré | Démarrer le backend sur le port 8080 |
| Le port 5173 est occupé | Un autre serveur Vite tourne déjà | L'arrêter, ou utiliser le port proposé par Vite |
| Erreur `EBADENGINE` à l'installation | Version de Node.js trop ancienne | Passer à Node.js 24 |
| Retour immédiat à la page de connexion | Jeton expiré ou refusé par le backend | Se reconnecter |
