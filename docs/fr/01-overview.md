# Vue d'ensemble

[⬅ Mise en place](00-setup.md) · [Architecture ➡](02-architecture.md)

## Le projet en quelques mots

**React Tutorial** est une application React 19 construite branche après branche. Elle consomme une API
REST Spring Boot sécurisée par JWT et forme un petit back-office de boutique, **ShopAdmin** : catalogue,
clients, commandes et gestion des accès.

Ce n'est pas seulement une application à lancer. C'est un **parcours** : chaque branche ajoute une
fonctionnalité et un petit nombre de notions, sur la base des précédentes.

## À qui s'adresse ce tutoriel

Il suppose que vous connaissez :

- JavaScript moderne (modules, `async` / `await`, déstructuration) ;
- les bases de React (composants, propriétés, `useState`, `useEffect`) ;
- les bases de HTTP (méthodes, codes de statut, JSON) ;
- les commandes Git courantes.

TypeScript aide, mais peut s'apprendre en chemin.

## Sommaire

| N° | Document | Contenu |
|---|---|---|
| 00 | [Mise en place](00-setup.md) | Installation, premier lancement, dépannage |
| 01 | Vue d'ensemble (cette page) | But, utilisateurs, parcours, vocabulaire |
| 02 | [Architecture](02-architecture.md) | Organisation du code et flux des données |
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

**Par où commencer ?**

| Vous voulez… | Lisez |
|---|---|
| Lancer l'application | 00 |
| Comprendre le code | 02, puis 05 |
| Suivre le tutoriel | 00, 02, 03, puis 05 à 11 dans l'ordre |
| Contribuer | 03 et 14 |

## Les utilisateurs

| Profil | Peut faire |
|---|---|
| Visiteur (non connecté) | Parcourir les catégories et les produits, créer un compte |
| Utilisateur connecté | En plus : tableau de bord, clients, commandes, profil |
| Administrateur (`ADMIN`) | En plus : créer, modifier, supprimer, gérer utilisateurs, rôles et permissions |

## Les écrans

| Route | Écran | Accès |
|---|---|---|
| `/login`, `/register`, `/activate-account` | Connexion et inscription | Public |
| `/forgot-password`, `/reset-password` | Mot de passe oublié | Public |
| `/categories`, `/categories/:id` | Catégories | Public |
| `/products`, `/products/:id` | Produits | Public |
| `/` | Tableau de bord | Connecté |
| `/profile` | Mon profil | Connecté |
| `/customers`, `/customers/:id` | Clients | Connecté |
| `/orders`, `/orders/:id` | Commandes | Connecté |
| `/users`, `/roles`, `/permissions` | Administration | `ADMIN` |

## Le modèle métier

```mermaid
flowchart LR
  Categorie[Catégorie] -- contient --> Produit
  Produit -- possède --> Image
  Utilisateur -- remplit --> Panier
  Panier -- "validé, devient" --> Commande
  Commande -- concerne --> Client
  Commande -- contient --> Ligne[Lignes de commande]
  Utilisateur -- a --> Role[Rôle] -- donne --> Permission
```

Ce schéma montre le point de vue de l'interface, d'après le [contrat d'API](../../contracts/API_CONTRACT.md).

## Le parcours d'apprentissage

```mermaid
flowchart LR
  core[core-architecture] --> auth --> rbac
  core --> categories --> products
  core --> customers
  products --> orders
  customers --> orders
```

| Branche | Ce que vous construisez | Ce que vous apprenez |
|---|---|---|
| `core-architecture` | Le socle | Axios et intercepteurs, gestion d'erreurs, routage, mise en page |
| `auth` | Comptes et session | JWT, Zustand, React Hook Form, Zod |
| `rbac` | Administration des accès | Droits, cases à cocher, envoi d'une différence |
| `categories` | Premier CRUD | `useQuery`, `useMutation`, clés de cache |
| `products` | Catalogue | Filtres serveur, *debounce*, conflit 409 |
| `customers` | Fiches clients | Requêtes liées, recherche |
| `orders` | Panier et commandes | Parcours en plusieurs étapes, statuts |

Chaque branche `feature/*` est fusionnée dans `develop`, puis une unique pull request mène de `develop` à
`master`. Aucune branche n'est supprimée.

```bash
git checkout feature/categories                        # voir le projet à cette étape
git log --merges --first-parent develop --oneline      # liste des fusions
git diff <commit-de-fusion>^1 <commit-de-fusion> --stat  # ce qu'une fusion a apporté
```

## Vocabulaire

| Terme | Signification |
|---|---|
| SPA | Application sur une seule page HTML, mise à jour sans rechargement |
| API REST | Interface HTTP exposant des ressources (`/products`, `/orders`…) |
| JWT | Jeton signé qui identifie l'utilisateur et porte ses droits |
| RBAC | Contrôle d'accès basé sur les rôles |
| CRUD | Créer, lire, modifier, supprimer |
| Hook | Fonction React commençant par `use`, qui réutilise de la logique |
| Cache | Copie locale des données du serveur, gérée par TanStack Query |
| Invalidation | Déclarer une donnée périmée pour qu'elle soit rechargée |
| Mutation | Opération qui modifie des données sur le serveur |
| *Debounce* | Attendre la fin de la saisie avant d'agir |

## Références

- [`contracts/API_CONTRACT.md`](../../contracts/API_CONTRACT.md) : seule source de vérité pour l'API. Le code du backend n'est jamais consulté.
- [`README.md`](../../README.md) : la spécification et les tâches de chaque branche.
- Maquette ShopAdmin : référence visuelle (barre latérale indigo, tableaux, menus « kebab », thèmes clair et sombre).
