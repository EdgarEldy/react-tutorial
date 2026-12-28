# Vue d'ensemble

**React Tutorial** est une application React 19 construite branche après branche. Elle consomme une
API REST Spring Boot sécurisée par JWT et forme un petit back-office de boutique : **ShopAdmin**.

L'objectif est pédagogique : chaque branche ajoute une fonctionnalité et un nombre limité de notions nouvelles.

## Sommaire

| N° | Document | Contenu |
|---|---|---|
| 00 | [Mise en place](00-setup.md) | Installation, lancement, scripts |
| 01 | Vue d'ensemble (cette page) | But, fonctionnalités, parcours |
| 02 | [Architecture](02-architecture.md) | Organisation du code, flux des données, état, erreurs |
| 03 | [Conventions](03-conventions.md) | Règles de code et de commits |
| 04 | [Dépendances](04-dependencies.md) | Chaque bibliothèque et son rôle |
| 05 | [`feature/core-architecture`](05-core-architecture.md) | Socle technique |
| 06 | [`feature/auth`](06-auth.md) | Authentification et profil |
| 07 | [`feature/rbac`](07-rbac.md) | Utilisateurs, rôles, permissions |
| 08 | [`feature/categories`](08-categories.md) | Catégories |
| 09 | [`feature/products`](09-products.md) | Produits et filtres |
| 10 | [`feature/customers`](10-customers.md) | Clients |
| 11 | [`feature/orders`](11-orders.md) | Panier et commandes |
| 12 | [Tableau de bord](12-dashboard.md) | Page d'accueil |
| 13 | [Tests et déploiement](13-testing-and-deployment.md) | Vitest, MSW, CI, Docker |
| 14 | [Limites connues](14-known-limitations.md) | Écarts entre l'intention et le code |

## Fonctionnalités

| Domaine | Ce que l'on peut faire | Accès en lecture | Modification |
|---|---|---|---|
| Compte | S'inscrire, activer, se connecter, réinitialiser le mot de passe, gérer son profil | Public, puis connecté | Utilisateur connecté |
| Administration | Gérer utilisateurs, rôles et permissions | `ADMIN` | `ADMIN` |
| Catégories | Liste, détail avec produits, CRUD | Public | `ADMIN` |
| Produits | Liste filtrée, détail avec images, CRUD | Public | `ADMIN` |
| Clients | Recherche, détail, historique d'achats, CRUD | Connecté | `ADMIN` |
| Commandes | Liste filtrée, détail, panier, statut, CRUD | Connecté | `ADMIN` |
| Tableau de bord | Compteurs et commandes récentes | Connecté | — |

## Pile technique en bref

React 19 · TypeScript strict · Vite · React Router 7 · TanStack Query 5 · Zustand · Axios ·
shadcn/ui (Radix UI) · Tailwind CSS 4 · React Hook Form · Zod · Vitest · Testing Library · MSW

Le détail figure dans [Dépendances](04-dependencies.md).

## Ordre des branches

```mermaid
flowchart LR
  core[core-architecture] --> auth --> rbac
  core --> categories --> products
  core --> customers
  products --> orders
  customers --> orders
```

Chaque branche `feature/*` est fusionnée dans `develop`. Une unique pull request de `develop` vers
`master` clôt le tutoriel. Aucune branche n'est supprimée : on peut relire chaque étape.

Pour voir ce qu'une fusion a apporté :

```bash
git log --merges --first-parent develop --oneline
git diff <commit-de-fusion>^1 <commit-de-fusion> --stat
```

## Références du projet

- **Contrat d'API** : [`contracts/API_CONTRACT.md`](../../contracts/API_CONTRACT.md), seule source de vérité pour les types et les points d'accès. Le code du backend n'est jamais consulté.
- **Spécification** : [`README.md`](../../README.md), la liste des tâches branche par branche.
- **Maquette** : ShopAdmin, référence visuelle commune (barre latérale indigo, barre supérieure, tableaux, menus « kebab », thème clair et sombre).
