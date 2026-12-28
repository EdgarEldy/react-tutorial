# Branche `feature/rbac`

[⬅ auth](06-auth.md) · [Sommaire](01-overview.md) · [categories ➡](08-categories.md)

**Objectif** : administrer qui a le droit de faire quoi.

**Dépend de** : `feature/auth`. Toutes les routes exigent le rôle `ADMIN`.

## Le modèle d'accès

```mermaid
flowchart LR
  Utilisateur -- "plusieurs à plusieurs" --> Rôle -- "plusieurs à plusieurs" --> Permission
```

Une permission est un couple `resource` + `action`, noté `PRODUCT:READ`. Le JWT transporte le résultat :
les rôles et les permissions de l'utilisateur.

## Écrans

| Route | Actions | Points d'accès |
|---|---|---|
| `/users` | Liste, modifier, gérer les rôles, verrouiller, déverrouiller, supprimer | `GET`, `PUT`, `DELETE /users`, `PATCH /users/{id}/lock`, `/unlock`, `/roles` |
| `/roles` | Liste, créer, renommer, gérer les permissions, supprimer | `GET`, `POST`, `PUT`, `DELETE /roles`, `PATCH /roles/{id}/permissions` |
| `/permissions` | Liste, créer, supprimer | `GET`, `POST`, `DELETE /permissions` |

## L'envoi d'une différence

Les dialogues « Manage roles » et « Manage permissions » présentent des cases à cocher. À
l'enregistrement, seul le **changement** est envoyé :

```json
{ "add": [3], "remove": [1] }
```

Le bouton **Save** reste désactivé tant que rien n'a changé. Chaque dialogue reçoit une propriété `key`
égale à l'identifiant de l'élément : React le recrée et réinitialise donc les cases à chaque sélection.

Les listes complètes de rôles et de permissions sont chargées avec `size=1000` et conservées 5 minutes.
Les permissions sont regroupées par ressource.

## Règles métier

| Règle | Traduction dans l'interface |
|---|---|
| Un administrateur ne peut ni se verrouiller ni se supprimer | Actions désactivées sur sa propre ligne |
| Supprimer un rôle ou une permission encore attribué renvoie 422 | Message affiché sous la ligne |
| Seuls les champs modifiés d'un utilisateur sont envoyés | `EditUserDialog` compare avec les valeurs d'origine |

## Fichiers

```text
features/users/        api, dialogs (EditUser, ManageRoles), pages/UsersPage
features/roles/        api, dialogs (RoleForm, ManagePermissions), pages/RolesPage
features/permissions/  api, dialogs (PermissionForm), pages/PermissionsPage
```

## Dépendance introduite

`@radix-ui/react-dropdown-menu` : les actions de ligne sont regroupées dans un menu « kebab », motif
repris ensuite par toutes les fonctionnalités.

## Tests

Services, hooks, pages et dialogues des trois domaines, dont la protection de son propre compte et
l'affichage des erreurs 422.
