# Limites connues

[⬅ Tests et déploiement](13-testing-and-deployment.md) · [Sommaire](01-overview.md)

Cette page décrit les écarts qui subsistent entre l'intention et le code. Ce sont de bons exercices.

## À confirmer avec le backend

| Sujet | Constat |
|---|---|
| Modification du profil | La page utilise `PUT /users/{id}`, réservé à `ADMIN` dans le contrat d'API : un utilisateur ordinaire recevrait un 403, désormais affiché |
| Filtres des commandes | `customerId` et `productId` sont prévus par la spécification mais absents du contrat : le backend pourrait les ignorer |
| Création d'une commande | Le contrat l'autorise à tout utilisateur connecté, l'interface la réserve à `ADMIN` |
| Commande à plusieurs articles | La modification est désactivée, faute de savoir ce que deviendraient les autres lignes |

## Choix à connaître

- Le jeton de rafraîchissement n'est pas utilisé : à l'expiration, il faut se reconnecter.
- Le jeton est stocké dans `localStorage`, lisible par tout script de la page.
- « Recent order value » ne porte que sur les 5 dernières commandes, et les compteurs chargent plus de données que nécessaire.
- La barre latérale montre « Customers » et « Orders » aux visiteurs, qui sont alors renvoyés vers la connexion.
- `<HasPermission>` est prêt mais aucun écran ne l'utilise : les droits reposent sur le rôle.

## Dette technique

- `npm audit` signale des avis sur `axios` et sur des outils de développement.
- `@radix-ui/react-tooltip` est déclaré mais inutilisé.
- Certaines pages importent `react-router`, présent seulement comme dépendance de `react-router-dom`.
- Le `Dockerfile` utilise Node 20, plus ancien que ce qu'exigent les outils de test.
- Les types liés aux commandes sont déclarés à la fois dans `customers` et dans `orders`.
