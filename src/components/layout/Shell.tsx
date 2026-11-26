/**
 * Shell layout component.
 *
 * WHY a Shell component?
 * The Shell is the persistent outer frame: a dark sidebar with navigation
 * links and a sticky top toolbar with the user menu. Every authenticated and
 * public route that uses the Shell (all routes except the auth pages) renders
 * its content inside <Outlet /> here.
 *
 * The Shell uses CSS variables from index.css (--sidebar-background, etc.)
 * so the colour scheme updates automatically when the dark class is toggled.
 *
 * Layout structure:
 *   <div class="flex h-screen">
 *     <aside class="sidebar">
 *       Logo, nav links, theme toggle
 *     </aside>
 *     <div class="main-area flex-1 flex flex-col">
 *       <header class="sticky toolbar">
 *         Page title, user menu
 *       </header>
 *       <main class="scroll area">
 *         <Outlet />  <- route content goes here
 *       </main>
 *     </div>
 *   </div>
 */

import {
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Package,
  ShoppingCart,
  Sun,
  Tag,
  UserRound,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { HasRole } from '@/components/auth/HasRole'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { logout } from '@/features/auth/api/auth.service'
import { cn } from '@/lib/utils'

/**
 * Shell layout: dark sidebar + sticky toolbar + scrollable main area.
 *
 * Used as the layout route element for all non-auth pages in router.tsx.
 * Authentication state is read from the Zustand store via useAuth() so the
 * nav links react when the user logs in or out.
 *
 * @returns {JSX.Element} Full-height shell with sidebar and outlet
 */
export function Shell(): JSX.Element {
  const { isAuthenticated, currentUser, clearToken } = useAuth()
  const navigate = useNavigate()

  // Dark mode state: persisted in localStorage so the preference survives a
  // page refresh. The 'dark' class on <html> activates the .dark CSS variables
  // defined in index.css.
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('theme') === 'dark'
    } catch {
      return false
    }
  })

  useEffect(() => {
    // Add or remove the 'dark' class on <html> based on the state.
    document.documentElement.classList.toggle('dark', isDark)
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light')
    } catch {
      // localStorage may be unavailable in some privacy contexts; ignore.
    }
  }, [isDark])

  /**
   * Log the user out: call POST /auth/logout to blacklist the JWT server-side,
   * then clear the local session and navigate to /login.
   *
   * WHY call clearToken() even if the backend call fails?
   * The business rule states: "logout must call the backend then clear the
   * session even if the call failed". This prevents a stuck state where the
   * user cannot log out because the server is temporarily unavailable.
   */
  const handleLogout = (): void => {
    // Fire-and-forget: the promise is not awaited so the UI responds instantly.
    // The .catch() ensures clearToken is always called regardless of server state.
    logout()
      .catch(() => {
        // Backend logout failure is non-fatal; local session is cleared below.
      })
      .finally(() => {
        clearToken()
        navigate('/login', { replace: true })
      })
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* ------------------------------------------------------------------ */}
      {/* Sidebar                                                              */}
      {/* ------------------------------------------------------------------ */}
      <aside
        className="flex h-full w-60 flex-shrink-0 flex-col"
        style={{ background: 'hsl(var(--sidebar-background))' }}
      >
        {/* Logo */}
        <div className="flex h-14 items-center border-b px-4"
          style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <Link
            to="/"
            className="flex items-center gap-2 font-semibold text-white"
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>React Tutorial</span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-2">
          <ul className="space-y-1">
            <NavItem to="/categories" icon={<Tag className="h-4 w-4" />} label="Categories" />
            <NavItem to="/products" icon={<Package className="h-4 w-4" />} label="Products" />

            {isAuthenticated && (
              <>
                <NavItem
                  to="/customers"
                  icon={<Users className="h-4 w-4" />}
                  label="Customers"
                />
                <NavItem
                  to="/orders"
                  icon={<ShoppingCart className="h-4 w-4" />}
                  label="Orders"
                />
              </>
            )}

            {/* Administration section -- visible to ADMIN only */}
            <HasRole role="ADMIN">
              <li className="mt-4 mb-1 px-2 text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'hsl(var(--sidebar-foreground) / 0.5)' }}>
                Administration
              </li>
              <NavItem to="/users" icon={<UserRound className="h-4 w-4" />} label="Users" />
              <NavItem to="/roles" icon={<Tag className="h-4 w-4" />} label="Roles" />
              <NavItem to="/permissions" icon={<Tag className="h-4 w-4" />} label="Permissions" />
            </HasRole>
          </ul>
        </nav>

        {/* Theme toggle at the bottom of the sidebar */}
        <div className="border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-white/70 hover:text-white hover:bg-white/10"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span className="ml-2">{isDark ? 'Light mode' : 'Dark mode'}</span>
          </Button>
        </div>
      </aside>

      {/* ------------------------------------------------------------------ */}
      {/* Main area: toolbar + content                                         */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Sticky top toolbar */}
        <header className="flex h-14 flex-shrink-0 items-center justify-between border-b bg-background px-6">
          <div className="text-sm text-muted-foreground">
            {/* Page-specific breadcrumb can be injected here in future branches */}
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                {/* Show first name or username from the loaded profile */}
                <span className="text-sm text-muted-foreground">
                  {currentUser
                    ? `${currentUser.first_name} ${currentUser.last_name}`
                    : 'Loading...'}
                </span>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/profile">Profile</Link>
                </Button>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  Logout
                </Button>
              </>
            ) : (
              <Button asChild variant="default" size="sm">
                <Link to="/login">
                  <LogIn className="h-4 w-4" />
                  Login
                </Link>
              </Button>
            )}
          </div>
        </header>

        {/* Scrollable main content area -- route content renders here */}
        <main className="flex-1 overflow-y-auto p-6">
          {/* <Outlet /> renders the matched child route element.
              This is what React Router replaces with the actual page content. */}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// NavItem helper -- a styled navigation link with active state
// ---------------------------------------------------------------------------

interface NavItemProps {
  to: string
  icon: React.ReactNode
  label: string
}

/**
 * A single sidebar navigation link.
 *
 * Uses NavLink from React Router which adds the `active` class automatically
 * when the current URL matches the `to` prop. We use that to highlight the
 * active route.
 */
function NavItem({ to, icon, label }: NavItemProps): JSX.Element {
  return (
    <li>
      <NavLink
        to={to}
        className={({ isActive }) =>
          cn(
            // Base styles for all nav links
            'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
            isActive
              ? // Active route: highlighted background and primary text
                'bg-sidebar-primary/20 text-sidebar-primary-foreground font-medium'
              : // Inactive: subtle text that brightens on hover
                'text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-white/10',
          )
        }
      >
        {icon}
        {label}
      </NavLink>
    </li>
  )
}
