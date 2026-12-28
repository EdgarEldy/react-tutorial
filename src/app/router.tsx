// The react-refresh/only-export-components rule is disabled for this file
// because it is a router configuration module, not a component module.
// It exports `router` (a plain object) alongside lazy component references.
// Fast refresh does not apply to configuration modules; this is intentional.
/* eslint-disable react-refresh/only-export-components */

/**
 * Application router.
 *
 * WHY createBrowserRouter instead of <BrowserRouter>?
 * createBrowserRouter is the data router API (introduced in React Router v6.4).
 * It enables route-level code splitting with React.lazy() without needing an
 * extra Suspense wrapper per route: the router itself handles the loading state.
 * It also enables future data loading patterns (loader, action) if the app
 * ever needs them.
 *
 * WHY lazy feature routes?
 * Lazy imports mean each feature's bundle is only downloaded when the user
 * first navigates to that route. The initial JS payload is kept small
 * regardless of how many features the app has.
 *
 * Route groups:
 * - Public routes (no auth required): login, register, activate, forgot/reset
 * - Shell routes (share the Shell layout): everything else
 *   - Open: categories, products (readable without login)
 *   - Protected: customers, orders (require a valid session)
 *   - Admin: users, roles, permissions (require ADMIN role)
 *
 * Feature routes are added here as each branch is implemented. The placeholders
 * below use inline lazy(() => ...) expressions so the router is valid from the
 * first run even before the feature pages exist.
 */

import { lazy } from 'react'
import { createBrowserRouter } from 'react-router-dom'

// Shell layout: persistent sidebar + toolbar, renders <Outlet /> in the main area.
// Loaded eagerly because it is on the critical render path.
import { Shell } from '@/components/layout/Shell'
import { NotFound } from '@/components/layout/NotFound'
import { RouteError } from '@/components/layout/RouteError'

// ProtectedRoute redirects to /login when no session is present.
// RoleRoute further restricts to a specific role.
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { RoleRoute } from '@/components/auth/RoleRoute'

// ---------------------------------------------------------------------------
// Lazy feature pages -- each import() is a separate network request, downloaded
// only when the user navigates to that route for the first time.
// ---------------------------------------------------------------------------

// Auth pages are intentionally NOT under the Shell layout: they have their
// own full-page centered layout defined within each page component.
const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const RegisterPage = lazy(() =>
  import('@/features/auth/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
const ActivateAccountPage = lazy(() =>
  import('@/features/auth/pages/ActivateAccountPage').then((m) => ({
    default: m.ActivateAccountPage,
  })),
)
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
)
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/pages/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
)
const ProfilePage = lazy(() =>
  import('@/features/auth/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)

// Categories -- public
const CategoriesPage = lazy(() =>
  import('@/features/categories/pages/CategoriesPage').then((m) => ({
    default: m.CategoriesPage,
  })),
)
const CategoryDetailPage = lazy(() =>
  import('@/features/categories/pages/CategoryDetailPage').then((m) => ({
    default: m.CategoryDetailPage,
  })),
)

// Products -- public
const ProductsPage = lazy(() =>
  import('@/features/products/pages/ProductsPage').then((m) => ({ default: m.ProductsPage })),
)
const ProductDetailPage = lazy(() =>
  import('@/features/products/pages/ProductDetailPage').then((m) => ({
    default: m.ProductDetailPage,
  })),
)

// Customers -- authenticated
const CustomersPage = lazy(() =>
  import('@/features/customers/pages/CustomersPage').then((m) => ({ default: m.CustomersPage })),
)
const CustomerDetailPage = lazy(() =>
  import('@/features/customers/pages/CustomerDetailPage').then((m) => ({
    default: m.CustomerDetailPage,
  })),
)

// Orders -- authenticated
const OrdersPage = lazy(() =>
  import('@/features/orders/pages/OrdersPage').then((m) => ({ default: m.OrdersPage })),
)
const OrderDetailPage = lazy(() =>
  import('@/features/orders/pages/OrderDetailPage').then((m) => ({
    default: m.OrderDetailPage,
  })),
)

// RBAC administration -- ADMIN only
const UsersPage = lazy(() =>
  import('@/features/users/pages/UsersPage').then((m) => ({ default: m.UsersPage })),
)
const RolesPage = lazy(() =>
  import('@/features/roles/pages/RolesPage').then((m) => ({ default: m.RolesPage })),
)
const PermissionsPage = lazy(() =>
  import('@/features/permissions/pages/PermissionsPage').then((m) => ({
    default: m.PermissionsPage,
  })),
)

/**
 * The application router.
 * Rendered via <RouterProvider router={router}> in src/app/index.tsx.
 *
 * Route hierarchy:
 * /                        Shell (layout)
 *   /                      redirect or home
 *   /categories            CategoriesPage
 *   /categories/:id        CategoryDetailPage
 *   /products              ProductsPage
 *   /products/:id          ProductDetailPage
 *   <ProtectedRoute>
 *     /customers           CustomersPage
 *     /customers/:id       CustomerDetailPage
 *     /orders              OrdersPage
 *     /orders/:id          OrderDetailPage
 *     /profile             ProfilePage
 *     <RoleRoute ADMIN>
 *       /users             UsersPage
 *       /roles             RolesPage
 *       /permissions       PermissionsPage
 * /login                   LoginPage (no Shell)
 * /register                RegisterPage (no Shell)
 * /activate-account        ActivateAccountPage (no Shell)
 * /forgot-password         ForgotPasswordPage (no Shell)
 * /reset-password          ResetPasswordPage (no Shell)
 * *                        NotFound
 */
export const router = createBrowserRouter([
  // ---------------------------------------------------------------------------
  // Public auth pages -- no shell layout, full-page centered forms
  // ---------------------------------------------------------------------------
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/activate-account', element: <ActivateAccountPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },

  // ---------------------------------------------------------------------------
  // Shell routes -- rendered inside the sidebar + toolbar layout
  // ---------------------------------------------------------------------------
  {
    element: <Shell />,
    // errorElement catches any unhandled render/loader error inside the Shell tree.
    errorElement: <RouteError />,
    children: [
      // Public (no auth required)
      { path: '/', element: <CategoriesPage /> },
      { path: '/categories', element: <CategoriesPage /> },
      { path: '/categories/:id', element: <CategoryDetailPage /> },
      { path: '/products', element: <ProductsPage /> },
      { path: '/products/:id', element: <ProductDetailPage /> },

      // Authenticated (ProtectedRoute redirects to /login if no session)
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/profile', element: <ProfilePage /> },
          { path: '/customers', element: <CustomersPage /> },
          { path: '/customers/:id', element: <CustomerDetailPage /> },
          { path: '/orders', element: <OrdersPage /> },
          { path: '/orders/:id', element: <OrderDetailPage /> },

          // ADMIN-only (RoleRoute renders 403/redirect for other roles)
          {
            element: <RoleRoute role="ADMIN" />,
            children: [
              { path: '/users', element: <UsersPage /> },
              { path: '/roles', element: <RolesPage /> },
              { path: '/permissions', element: <PermissionsPage /> },
            ],
          },
        ],
      },
    ],
  },

  // 404 catch-all
  { path: '*', element: <NotFound /> },
])
