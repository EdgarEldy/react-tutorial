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

## Extrait commenté

```ts
const totalRevenue = recentOrders.reduce((sum, order) => sum + order.total_amount, 0)
```

Ce n'est pas le chiffre d'affaires total : seules les 5 commandes reçues sont additionnées. Un vrai
indicateur global devrait être calculé par le backend.

## Essayer

1. Ouvrez `/` après connexion et cliquez sur chaque carte : elle mène à la liste correspondante.
2. Arrêtez le backend et rechargez les données avec **Try again** après l'avoir relancé.

## Fichier

`src/features/dashboard/pages/DashboardPage.tsx`
