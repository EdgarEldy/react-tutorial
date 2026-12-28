# Branch `feature/rbac`

[⬅ auth](06-auth.md) · [Table of contents](01-overview.md) · [categories ➡](08-categories.md)

**Goal**: administer who is allowed to do what.

**Depends on**: `feature/auth`. Every route requires the `ADMIN` role.

## The access model

```mermaid
flowchart LR
  User -- "many to many" --> Role -- "many to many" --> Permission
```

A permission is a `resource` + `action` pair, written `PRODUCT:READ`. The JWT carries the result: the
user's roles and permissions.

## Screens

| Route | Actions | Endpoints |
|---|---|---|
| `/users` | List, edit, manage roles, lock, unlock, delete | `GET`, `PUT`, `DELETE /users`, `PATCH /users/{id}/lock`, `/unlock`, `/roles` |
| `/roles` | List, create, rename, manage permissions, delete | `GET`, `POST`, `PUT`, `DELETE /roles`, `PATCH /roles/{id}/permissions` |
| `/permissions` | List, create, delete | `GET`, `POST`, `DELETE /permissions` |

## Sending a diff

The "Manage roles" and "Manage permissions" dialogs show checkboxes. On save only the **change** is sent:

```json
{ "add": [3], "remove": [1] }
```

**Save** stays disabled while nothing changed. Each dialog receives a `key` equal to the item id, so React
recreates it and resets the checkboxes on every selection.

Full role and permission lists are loaded with `size=1000` and kept for 5 minutes. Permissions are grouped
by resource.

## Business rules

| Rule | In the interface |
|---|---|
| An administrator cannot lock or delete their own account | Actions disabled on their own row |
| Deleting a role or permission still assigned returns 422 | Message shown under the row |
| Only the modified user fields are sent | `EditUserDialog` compares with the original values |

## Files

```text
features/users/        api, dialogs (EditUser, ManageRoles), pages/UsersPage
features/roles/        api, dialogs (RoleForm, ManagePermissions), pages/RolesPage
features/permissions/  api, dialogs (PermissionForm), pages/PermissionsPage
```

## Dependency introduced

`@radix-ui/react-dropdown-menu`: row actions are grouped in a "kebab" menu, a pattern every later feature
reuses.

## Code excerpt: computing the diff

```ts
const original = new Set(user?.roles.map((r) => r.id) ?? [])
for (const id of checkedIds) {
  if (!original.has(id)) add.push(id)
}
for (const id of original) {
  if (!checkedIds.has(id)) remove.push(id)
}
```

## Code excerpt: protecting yourself

```tsx
const isSelf = 
  user.id === currentUser?.id || user.username === claims?.sub || user.email === claims?.sub
<DropdownMenuItem disabled={isSelf}>Delete</DropdownMenuItem>
```

While the profile is loading, the token subject (`claims.sub`) also identifies your row. The backend remains
the last line of defence (422 when locking your own account).

## What you learn

- Many-to-many relations edited with checkboxes.
- Resetting a component's state with the `key` prop.
- `setQueryData` to update a user's detail with the server response.

## Try it

1. Create a role, then a `REPORT:READ` permission, and assign it to the role.
2. Try to delete that permission: the backend refuses and the message shows under the row.
3. Open the menu on your own row: "Lock" and "Delete" are disabled.

## Tests

| Test file | Cases |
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
