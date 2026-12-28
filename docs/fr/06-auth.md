# Branche `feature/auth`

[⬅ core-architecture](05-core-architecture.md) · [Sommaire](01-overview.md) · [rbac ➡](07-rbac.md)

**Objectif** : permettre à une personne de créer un compte, de se connecter et de gérer son profil.

**Dépend de** : `feature/core-architecture`.

## Écrans

| Route | Appel | Comportement |
|---|---|---|
| `/login` | `POST /auth/login`, puis `GET /auth/me` | Sur 401, le message du backend s'affiche dans le formulaire. Sinon retour à `returnUrl` ou `/` |
| `/register` | `POST /auth/register` | Les deux mots de passe doivent correspondre ; puis écran « Check your email » |
| `/activate-account` | `POST /auth/activate-account` | E-mail et code à 6 chiffres reçu par e-mail |
| `/forgot-password` | `POST /auth/forgot-password` | Toujours la même confirmation, pour ne pas révéler quels comptes existent |
| `/reset-password?token=…` | `POST /auth/reset-password` | Sans jeton dans l'URL, la page indique un lien invalide |
| `/profile` | `PUT /users/{id}` | Informations, rôles, permissions et dialogue de modification |

## Parcours d'inscription

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant A as Application
  participant B as Backend
  U->>A: Formulaire d'inscription
  A->>B: POST /auth/register
  B-->>U: E-mail avec un code à 6 chiffres
  U->>A: E-mail + code
  A->>B: POST /auth/activate-account
  A-->>U: Redirection vers /login
```

## Parcours de connexion

1. `publicApi` envoie l'e-mail et le mot de passe.
2. `setToken` enregistre le jeton et en extrait rôles et permissions.
3. `getCurrentUser` charge le profil ; un échec ici n'annule pas la connexion.
4. Redirection vers la page demandée au départ.

La déconnexion (dans le `Shell`) appelle `POST /auth/logout` pour invalider le jeton côté serveur, puis
efface la session **même si l'appel échoue**.

## Fichiers

```text
features/auth/
├── api/auth.service.ts     login, register, activateAccount, forgotPassword,
│                           resetPassword, logout, refreshToken, getCurrentUser, updateProfile
├── pages/                  Login, Register, ActivateAccount, ForgotPassword, ResetPassword, Profile
├── types/index.ts
└── auth.routes.tsx         Routes publiques et routes protégées
```

Ajouts partagés : `form.tsx`, `input.tsx`, `select.tsx`, `password-input.tsx` (bouton afficher / masquer), `label`,
`badge`, `separator`.

## Dépendances introduites

`react-hook-form`, `zod`, `@hookform/resolvers` : voir [Dépendances](04-dependencies.md).

## Validation

| Champ | Règle |
|---|---|
| `email` | Obligatoire, format e-mail |
| `username` | 3 à 50 caractères |
| `password` | Obligatoire (la politique est appliquée par le backend) |
| `confirm_password` | Identique au mot de passe |
| `activation_code` | Exactement 6 chiffres |

## Extrait commenté : la connexion

```ts
onSuccess: async (data) => {
  setAuthError(null)
  setToken(data.access_token)          // rôles et permissions lus dans le jeton
  try {
    const user = await getCurrentUser() // profil affiché dans la barre supérieure
    setCurrentUser(user)
  } catch {
    // la connexion reste valable même si le profil ne se charge pas
  }
  const returnUrl = searchParams.get('returnUrl') ?? '/'
  navigate(returnUrl, { replace: true })
}
```

## Extrait commenté : comparer deux champs avec Zod

```ts
.refine((data) => data.password === data.confirm_password, {
  message: 'Passwords do not match',
  path: ['confirm_password'],   // le message s'affiche sous le second champ
})
```

## Ce que l'on apprend

- Un JWT se lit côté navigateur, mais ne s'y vérifie pas.
- Un store Zustand est utilisable hors des composants (`useAuthStore.getState()`), par exemple dans un intercepteur.
- `setError` de React Hook Form replace les erreurs du backend sur les bons champs.
- Une réponse volontairement neutre protège contre l'énumération des comptes.

## Essayer

1. Inscrivez-vous avec deux mots de passe différents : le formulaire bloque sans appeler l'API.
2. Connectez-vous avec un mauvais mot de passe : le message apparaît dans le formulaire.
3. Demandez une réinitialisation pour une adresse inconnue : la confirmation est identique.

## Tests

| Fichier de test | Cas |
|---|---|
| `auth.service.test.ts` | 10 |
| `ActivateAccountPage.test.tsx` | 11 |
| `ForgotPasswordPage.test.tsx` | 10 |
| `LoginPage.test.tsx` | 12 |
| `ProfilePage.test.tsx` | 17 |
| `RegisterPage.test.tsx` | 14 |
| `ResetPasswordPage.test.tsx` | 13 |
| `auth.store.test.ts` | 20 |

## Voir aussi

[Limites connues](14-known-limitations.md) : profil après rechargement et erreurs réseau sur ces formulaires.
