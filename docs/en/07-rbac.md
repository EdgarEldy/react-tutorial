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

## Tests

Services, hooks, pages and dialogs of the three areas, including own-account protection and 422 display.
