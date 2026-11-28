# Core, auth et RBAC

Le socle contient les instances Axios, le mapper d'erreurs, les stores, les guards, le shell, le theme sombre et les routes publiques.

Les GET publics utilisent `publicApi`. Les mutations protegees utilisent `api`.

Les routes administratives utilisent `ProtectedRoute`, `RoleRoute` et `HasRole`. Les claims du JWT pilotent les roles et permissions.
