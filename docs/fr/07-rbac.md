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

## Extrait commenté : calculer la différence

```ts
const original = new Set(user?.roles.map((r) => r.id) ?? [])
for (const id of checkedIds) {
  if (!original.has(id)) add.push(id)
}
for (const id of original) {
  if (!checkedIds.has(id)) remove.push(id)
}
```

## Extrait commenté : se protéger de soi-même

```tsx
const isSelf = 
  user.id === currentUser?.id || user.username === claims?.sub || user.email === claims?.sub
<DropdownMenuItem disabled={isSelf}>Delete</DropdownMenuItem>
```

Tant que le profil charge, le sujet du jeton (`claims.sub`) identifie aussi votre ligne. Le backend reste le
dernier rempart (422 si l'on verrouille son propre compte).

## Ce que l'on apprend

- Les relations « plusieurs à plusieurs » et leur édition par cases à cocher.
- Réinitialiser l'état d'un composant avec la propriété `key`.
- `setQueryData` pour mettre à jour le détail d'un utilisateur avec la réponse du serveur.

## Essayer

1. Créez un rôle, puis une permission `REPORT:READ`, et attribuez-la au rôle.
2. Tentez de supprimer cette permission : le backend refuse et le message s'affiche sous la ligne.
3. Ouvrez le menu de votre propre ligne : « Lock » et « Delete » sont désactivés.

## Tests

| Fichier de test | Cas |
|---|---|
| `permissions.service.test.ts` | 9 |
| `usePermissionMutations.test.tsx` | 4 |
| `usePermissions.test.tsx` | 5 |
| `PermissionFormDialog.test.tsx` | 13 |
| `PermissionsPage.test.tsx` | 8 |
| `roles.service.test.ts` | 13 |
| `useRoleMutations.test.tsx` | 8 |
| `useRoles.test.tsx` | 5 |
| `ManagePermissionsDialog.test.tsx` | 11 |
| `RoleFormDialog.test.tsx` | 14 |
| `RolesPage.test.tsx` | 9 |
| `useUserMutations.test.tsx` | 9 |
| `useUsers.test.tsx` | 6 |
| `users.service.test.ts` | 15 |
| `EditUserDialog.test.tsx` | 9 |
| `ManageRolesDialog.test.tsx` | 9 |
| `UsersPage.test.tsx` | 13 |
