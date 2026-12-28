# Limites connues

[⬅ Tests et déploiement](13-testing-and-deployment.md) · [Sommaire](01-overview.md)

Cette page décrit les écarts relevés entre l'intention et le code actuel. Ce sont de bons exercices.

## Comportements à corriger

| Sujet | Constat | Piste |
|---|---|---|
| Rechargement d'une page protégée | La session n'est restaurée qu'après le premier rendu : `ProtectedRoute` renvoie vers `/login` alors que le jeton est valide (constaté dans le navigateur) | Initialiser le store depuis `localStorage` avant le premier rendu |
| Profil après rechargement | `app/index.tsx` restaure le jeton sans appeler `GET /auth/me`. `currentUser` reste vide : après un rechargement sur une page publique puis une navigation, `/profile` affiche « Loading profile... » sans fin, la barre supérieure n'a pas de nom, et un administrateur n'est plus protégé contre les actions sur sa propre ligne | Appeler `getCurrentUser` après `setToken`, comme le faisait le commit `6052ee0` de `feature/auth`, absent du code actuel |
| Réglages du cache | `setDefaultOptions` dans `app/index.tsx` **remplace** toutes les options : `staleTime` de 60 s et `retry: 1` de `queryClient.ts` sont perdus | Regrouper toutes les options dans `queryClient.ts` |
| Erreurs sur les formulaires de compte | Connexion, inscription, activation et réinitialisation définissent leur propre `onError`, qui remplace le toast global : une panne réseau ou serveur n'affiche rien | Traiter `SERVER` et `NETWORK` dans ces pages |
| Modification du profil | La page utilise `PUT /users/{id}`, classé réservé à `ADMIN` dans la spécification : un utilisateur ordinaire risque un 403 | Vérifier avec le backend |

## Choix à connaître

- Le jeton de rafraîchissement n'est pas utilisé : à l'expiration, il faut se reconnecter.
- Le jeton est stocké dans `localStorage`, lisible par tout script de la page.
- « Recent order value » ne porte que sur 5 commandes, sans tri explicite, et les compteurs chargent plus de données que nécessaire.
- La barre latérale montre « Customers » et « Orders » aux visiteurs, qui sont alors renvoyés vers la connexion.
- `<HasPermission>` est prêt mais aucun écran ne l'utilise : les droits reposent sur le rôle.

## Dette technique

- `@radix-ui/react-tooltip` est déclaré mais inutilisé.
- Certaines pages importent `react-router`, présent seulement comme dépendance de `react-router-dom`.
- Le `Dockerfile` utilise Node 20, plus ancien que ce qu'exigent les outils de test.
- Les types liés aux commandes sont déclarés à la fois dans `customers` et dans `orders`.

## État des tests selon la branche

Sur `feature/docs`, telle qu'elle a été examinée, 8 tests des pages utilisateurs, rôles et permissions
échouent (516 réussissent) : ils n'ouvrent pas le menu « kebab » avant de chercher les actions. La branche
`develop` contient des commits qui corrigent ces tests et passent la CI à Node.js 24.
