# Mise en place

[⬅ Sommaire](01-overview.md) · [Architecture ➡](02-architecture.md)

Comptez quatre étapes : vérifier les outils, installer, démarrer le backend, démarrer le frontend.

## Prérequis

| Outil | Version | Pourquoi |
|---|---|---|
| Node.js | 24 recommandé, au minimum 22.22.2 | Vite, Vitest, jsdom, ESLint et MSW exigent une version récente |
| npm | fourni avec Node.js | Dépendances et scripts |
| Git | récente | Récupérer le dépôt et naviguer entre les branches |
| Backend [`spring-boot-tutorial`](https://github.com/EdgarEldy/spring-boot-tutorial) | sur `http://localhost:8080` | Toutes les données viennent de l'API |
| Docker (facultatif) | récente | Version de production avec nginx |

Vérifiez vos versions :

```bash
node --version
npm --version
git --version
```

## Étape 1 : installer

```bash
git clone https://github.com/EdgarEldy/react-tutorial.git
cd react-tutorial
git checkout develop
npm install
```

## Étape 2 : démarrer le backend

Dans le dépôt `spring-boot-tutorial`, au choix :

```bash
docker-compose up
```

```bash
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

**Contrôle** : `http://localhost:8080/swagger-ui.html` affiche la documentation interactive de l'API.

## Étape 3 : démarrer le frontend

```bash
npm run dev
```

**Contrôle** : `http://localhost:5173/categories` affiche la liste des catégories, sans connexion. Une
liste vide est normale sur une base neuve.

### Le proxy de développement

```mermaid
flowchart LR
  N[Navigateur] -- "localhost:5173/api/v1/..." --> V[Serveur Vite] --> B["localhost:8080"]
```

Il n'y a donc pas de problème de CORS et aucune adresse de serveur dans le code. Configuration :
[`vite.config.ts`](../../vite.config.ts).

## Étape 4 : créer un compte

1. Ouvrez `/register` et remplissez le formulaire.
2. Le backend envoie un code à 6 chiffres par e-mail : sa configuration d'envoi doit donc fonctionner.
3. Saisissez l'e-mail et le code sur `/activate-account`.
4. Connectez-vous sur `/login`.

Les écrans d'administration exigent le rôle `ADMIN`. L'attribution du premier administrateur dépend du
backend : consultez la documentation de `spring-boot-tutorial`.

## Variables d'environnement

| Variable | Valeur par défaut | Rôle |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | Préfixe de toutes les requêtes (`src/lib/axios.ts`) |

Aucun fichier `.env` n'est nécessaire en développement. Pour une valeur personnelle, créez `.env.local`,
ignoré par Git.

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement avec rechargement à chaud |
| `npm run lint` | Analyse statique avec ESLint |
| `npm test` | Tous les tests, une fois |
| `npm run test:watch` | Tests relancés à chaque modification |
| `npm run test:coverage` | Tests avec rapport de couverture |
| `npm run build` | Vérification des types puis build dans `dist/` |
| `npm run preview` | Sert le résultat du build |

Pour ne tester qu'une fonctionnalité :

```bash
npx vitest run src/features/categories
```

Les tests n'ont pas besoin du backend : les requêtes sont simulées par MSW.

## Vérifier l'ensemble

```bash
npm run lint
npm test
npm run build
```

> Selon la branche extraite, certains tests peuvent échouer : voir les [limites connues](14-known-limitations.md).

## Avec Docker

```bash
docker-compose up --build
```

L'application est servie par nginx sur `http://localhost:3000`. L'image `spring-boot-tutorial:latest`
déclarée dans `docker-compose.yml` doit exister au préalable.

## Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| Erreur sur les listes (500, 502 ou « Unable to connect ») | Backend arrêté | Le démarrer sur le port 8080 |
| Port 5173 occupé | Un autre serveur Vite tourne | L'arrêter, ou utiliser le port proposé |
| `EBADENGINE` à l'installation | Node.js trop ancien | Passer à Node.js 24 |
| Retour à `/login` après un rechargement | Défaut connu de restauration de session | Se reconnecter ; voir les [limites connues](14-known-limitations.md) |
| Retour à `/login` en cours d'usage | Jeton expiré ou refusé | Se reconnecter |
| Aucun e-mail d'activation | Envoi d'e-mails non configuré côté backend | Vérifier la configuration du backend |
| Menu « Admin » absent | Le compte n'a pas le rôle `ADMIN` | Attribuer le rôle, puis se reconnecter |
