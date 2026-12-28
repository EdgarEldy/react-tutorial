# Tableau de bord

[⬅ orders](11-orders.md) · [Sommaire](01-overview.md) · [Tests et déploiement ➡](13-testing-and-deployment.md)

La route `/` affiche le tableau de bord ShopAdmin. Il a été ajouté avec la branche `feature/docs`, en
remplacement d'une redirection provisoire vers la page des catégories. Il est réservé aux utilisateurs
connectés.

## Contenu

| Carte | Valeur | Source |
|---|---|---|
| Categories | Nombre de catégories | `useAllCategories` |
| Products | `totalElements` | `useProducts` |
| Customers | `totalElements` | `useCustomers` |
| Recent order value | Somme des `total_amount` des 5 commandes affichées | `useOrders` |

Sous les cartes, le tableau **Recent orders** reprend ces 5 commandes avec un lien vers chacune.

## Ce qu'il montre sur React Query

La page combine quatre requêtes : elle affiche un seul indicateur de chargement tant que l'une d'elles
travaille, et un seul bandeau d'erreur dont le bouton les relance toutes.

Elle ne possède ni service ni types : elle réutilise ceux des autres fonctionnalités.

## Fichier

`src/features/dashboard/pages/DashboardPage.tsx`
