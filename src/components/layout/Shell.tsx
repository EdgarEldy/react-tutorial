/**
 * Shell layout: dark indigo sidebar + white toolbar + scrollable content area.
 *
 * WHY a Shell component? The Shell is the persistent outer frame for all
 * non-auth pages. The sidebar and toolbar are shared across every route;
 * only the <Outlet /> (content area) changes on navigation.
 *
 * @returns {JSX.Element} Full-height shell wrapping the matched child route
 */

import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  Package,
  Shield,
  ShoppingCart,
  Sun,
  Tag,
  UserRound,
  Users,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { HasRole } from '@/components/auth/HasRole'
import { useAuth } from '@/hooks/useAuth'
import { logout } from '@/features/auth/api/auth.service'
import { cn } from '@/lib/utils'

/** Maps the current URL pathname to a toolbar-visible page title. */
function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard'
  if (pathname.startsWith('/categories')) return 'Categories'
  if (pathname.startsWith('/products')) return 'Products'
  if (pathname.startsWith('/customers')) return 'Customers'
  if (pathname.startsWith('/orders')) return 'Orders'
  if (pathname.startsWith('/users')) return 'Users'
  if (pathname.startsWith('/roles')) return 'Roles'
  if (pathname.startsWith('/permissions')) return 'Permissions'
  if (pathname.startsWith('/profile')) return 'Profile'
  return 'ShopAdmin'
}

export function Shell(): JSX.Element {
  const { isAuthenticated, currentUser, roles, clearToken } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Dark mode: persisted in localStorage so the preference survives a page refresh.
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('theme') === 'dark'
    } catch {
      return false
    }
  })

  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // The 'dark' class on <html> activates the .dark CSS variables in index.css.
    document.documentElement.classList.toggle('dark', isDark)
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light')
    } catch {
      // localStorage unavailable in some privacy contexts
    }
  }, [isDark])

  // Close the user dropdown when a click lands outside the trigger and panel.
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent): void {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  /**
   * POST /auth/logout to blacklist the JWT, then always clear the local
   * session so a failed backend call never leaves the user stuck.
   */
  const handleLogout = (): void => {
    logout()
      .catch(() => {
        // Backend logout failure is non-fatal; local session is cleared below.
      })
      .finally(() => {
        clearToken()
        navigate('/login', { replace: true })
      })
  }

  // Avatar initials: first letter of first and last name.
  const initials: string = currentUser
    ? `${currentUser.first_name.charAt(0)}${currentUser.last_name.charAt(0)}`.toUpperCase()
    : '?'

  // Primary role label shown under the user's name in the toolbar dropdown.
  const primaryRole: string = roles[0] ?? ''

  const pageTitle = getPageTitle(location.pathname)

  return (
    <div className="flex h-screen overflow-hidden bg-background">

      {/* ================================================================== */}
      {/* Sidebar                                                              */}
      {/* ================================================================== */}
      <aside className="flex h-full w-[248px] shrink-0 flex-col bg-sidebar-background">

        {/* Brand */}
        <div
          className="flex items-center gap-2.5 px-5 py-5"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
        >
          <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-sidebar-primary text-[17px]">
            🛒
          </div>
          <div>
            <div className="text-[15px] font-bold leading-tight text-white">ShopAdmin</div>
            <div className="text-[11px] text-sidebar-foreground">React Tutorial</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex flex-1 flex-col gap-px overflow-y-auto px-2.5 py-3">
          <SectionTitle label="Main" />
          <NavItem to="/" end icon={<LayoutDashboard className="h-[17px] w-[17px]" />} label="Dashboard" />
          <NavItem to="/categories" icon={<Tag className="h-[17px] w-[17px]" />} label="Categories" />
          <NavItem to="/products" icon={<Package className="h-[17px] w-[17px]" />} label="Products" />
          <NavItem to="/customers" icon={<Users className="h-[17px] w-[17px]" />} label="Customers" />
          <NavItem to="/orders" icon={<ShoppingCart className="h-[17px] w-[17px]" />} label="Orders" />

          {/* Administration: visible only to users with the ADMIN role */}
          <HasRole role="ADMIN">
            <SectionTitle label="Admin" />
            <NavItem to="/users" icon={<UserRound className="h-[17px] w-[17px]" />} label="Users" />
            <NavItem to="/roles" icon={<Shield className="h-[17px] w-[17px]" />} label="Roles" />
            <NavItem to="/permissions" icon={<Lock className="h-[17px] w-[17px]" />} label="Permissions" />
          </HasRole>
        </nav>

        {/* Footer: sign-out button */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', padding: '12px 10px' }}>
          {isAuthenticated ? (
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2.5 text-[13.5px] font-medium text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut className="h-[17px] w-[17px] shrink-0 opacity-85" />
              Sign out
            </button>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-2.5 rounded-[7px] px-2.5 py-2.5 text-[13.5px] font-medium text-sidebar-foreground/60 transition-colors hover:bg-white/10 hover:text-sidebar-foreground"
            >
              <LogOut className="h-[17px] w-[17px] shrink-0 opacity-85" />
              Sign in
            </Link>
          )}
        </div>
      </aside>

      {/* ================================================================== */}
      {/* Main area: toolbar + scrollable content                             */}
      {/* ================================================================== */}
      <div className="flex flex-1 flex-col overflow-hidden">

        {/* Sticky toolbar */}
        <header className="flex h-16 shrink-0 items-center gap-4 border-b bg-card px-6">
          <span className="flex-1 text-base font-bold">{pageTitle}</span>

          <div className="flex items-center gap-2.5">

            {/* Theme toggle */}
            <button
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-border bg-card text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications (cosmetic placeholder, no feature yet) */}
            <button
              aria-label="Notifications"
              className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-border bg-card text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
            >
              <Bell className="h-4 w-4" />
            </button>

            {/* User area: dropdown when authenticated, sign-in link otherwise */}
            {isAuthenticated ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen((o) => !o)}
                  className="flex items-center gap-2.5 rounded-[8px] border border-border bg-transparent px-2.5 py-1.5 transition-colors hover:bg-primary/10"
                >
                  <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-primary text-[13px] font-bold text-white">
                    {initials}
                  </div>
                  <div className="text-left leading-tight">
                    <span className="block text-[13px] font-semibold">
                      {currentUser
                        ? `${currentUser.first_name} ${currentUser.last_name}`
                        : 'Loading...'}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">{primaryRole}</span>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
                </button>

                {/* Dropdown panel */}
                {userMenuOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[220px] overflow-hidden rounded-[12px] border border-border bg-card shadow-lg">
                    <div className="flex items-center gap-3 px-3.5 py-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-[17px] font-bold text-white">
                        {initials}
                      </div>
                      <div>
                        <div className="text-[13.5px] font-bold">
                          {currentUser
                            ? `${currentUser.first_name} ${currentUser.last_name}`
                            : '...'}
                        </div>
                        <div className="text-[12px] text-muted-foreground">
                          {currentUser?.email ?? ''}
                        </div>
                      </div>
                    </div>
                    <div className="h-px bg-border" />
                    <Link
                      to="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 text-[13.5px] font-medium transition-colors hover:bg-primary/10 hover:text-primary"
                    >
                      <UserRound className="h-[15px] w-[15px]" />
                      View profile
                    </Link>
                    <div className="h-px bg-border" />
                    <button
                      onClick={() => { setUserMenuOpen(false); handleLogout() }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-[13.5px] font-medium text-red-500 transition-colors hover:bg-red-500/8 hover:text-red-600"
                    >
                      <LogOut className="h-[15px] w-[15px]" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary/90"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        {/* Scrollable content area: the matched route renders here */}
        <main className="flex-1 overflow-y-auto p-6">
          {/* <Outlet /> is React Router's placeholder for the matched child route. */}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Private sub-components
// ---------------------------------------------------------------------------

interface NavItemProps {
  to: string
  icon: React.ReactNode
  label: string
  end?: boolean
}

/**
 * Sidebar navigation link with active-state highlight.
 *
 * WHY NavLink? React Router's NavLink automatically provides an `isActive`
 * boolean so the indigo highlight applies without manual path comparisons.
 *
 * @param props - `to` route, `icon` element, `label` string, optional `end`
 * @returns {JSX.Element} Styled anchor element
 */
function NavItem({ to, icon, label, end }: NavItemProps): JSX.Element {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-[7px] px-2.5 py-2.5 text-[13.5px] font-medium transition-colors',
          isActive
            ? // Active: filled indigo background matching the mockup sidebar-active colour.
              'bg-sidebar-primary text-white'
            : 'text-sidebar-foreground/70 hover:bg-white/10 hover:text-sidebar-foreground',
        )
      }
    >
      <span className="shrink-0 opacity-85">{icon}</span>
      {label}
    </NavLink>
  )
}

/**
 * Sidebar section header label.
 *
 * WHY a separate component? Keeps section-title rendering identical in both
 * the Main and Admin sections without duplicating the className string.
 *
 * @param props - `label` text to display
 * @returns {JSX.Element} Styled uppercase section header
 */
function SectionTitle({ label }: { label: string }): JSX.Element {
  return (
    <p
      className="px-2.5 pb-1 pt-3 text-[10px] font-bold uppercase tracking-widest"
      style={{ color: 'rgba(165,180,252,0.45)' }}
    >
      {label}
    </p>
  )
}
