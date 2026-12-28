# Dependencies

[⬅ Table of contents](01-overview.md)

Versions are those declared in [`package.json`](../../package.json). `^` allows minor updates, `~` patches only.

## Runtime dependencies

Shipped to the browser.

### Foundation

| Package | Version | Role | Where | Branch |
|---|---|---|---|---|
| `react` | ^19.3.1 | UI library: components and hooks | Everywhere | initial |
| `react-dom` | ^19.3.1 | Renders React into the DOM (`createRoot`) | `src/main.tsx` | initial |
| `react-router-dom` | ^7.18.7 | Routes, navigation, URL parameters, lazy loading | `src/app/router.tsx` | core |

### Data and state

| Package | Version | Role | Where | Branch |
|---|---|---|---|---|
| `axios` | ^1.21.1 | HTTP client with interceptors (token, errors) | `src/lib/axios.ts` | core |
| `@tanstack/react-query` | ^5.108.4 | Server data cache, loading states, invalidation | `features/*/api/` | core |
| `zustand` | ^5.1.0 | Small global store for the session | `src/stores/auth.store.ts` | core |

### Forms

| Package | Version | Role | Where | Branch |
|---|---|---|---|---|
| `react-hook-form` | ^7.92.0 | Form state with few re-renders | Auth pages, dialogs | auth |
| `zod` | ^4.6.7 | Validation schemas that also produce TypeScript types | Same | auth |
| `@hookform/resolvers` | ^7.0.9 | Bridge between React Hook Form and Zod (`zodResolver`) | Same | auth |

### Interface components

[shadcn/ui](https://ui.shadcn.com/) is not a package: its code is **copied** into `src/components/ui/`
and relies on these libraries.

| Package | Version | Role | Branch |
|---|---|---|---|
| `@radix-ui/react-dialog` | ^1.3.1 | Accessible modals (focus, Escape key) | core |
| `@radix-ui/react-dropdown-menu` | ^2.2.1 | Row "kebab" menus | rbac |
| `@radix-ui/react-select` | ^2.4.1 | Accessible select lists | core |
| `@radix-ui/react-label` | ^2.1.17 | Labels linked to their fields | core |
| `@radix-ui/react-separator` | ^1.2.0 | Visual separator | core |
| `@radix-ui/react-slot` | ^1.5.0 | `asChild` prop: a button that becomes a link | core |
| `@radix-ui/react-tooltip` | ^1.4.1 | Tooltips (installed, **not used yet**) | core |

### Styling and feedback

| Package | Version | Role | Branch |
|---|---|---|---|
| `tailwindcss` | ^4.3.5 | Utility CSS; the theme is in `src/index.css` | core |
| `@tailwindcss/vite` | ^4.3.5 | Tailwind 4 integration for Vite | core |
| `class-variance-authority` | ^0.7.1 | Component variants (`variant`, `size`) | core |
| `clsx` | ^2.1.1 | Conditional class names | core |
| `tailwind-merge` | ^3.7.1 | Resolves conflicting Tailwind classes; combined with `clsx` in `cn()` | core |
| `lucide-react` | ^1.81.0 | SVG icons | core |
| `react-hot-toast` | ^2.6.1 | Temporary notifications, through `src/lib/toast.ts` | core |

## How they work together

| Need | Chain |
|---|---|
| Show data | `axios` fetches, `@tanstack/react-query` caches, `react` renders |
| Validate a form | `zod` describes, `@hookform/resolvers` connects, `react-hook-form` holds the state |
| Build a component | Radix brings accessibility, Tailwind styling, `cva` variants, `cn()` merging |
| Test | `vitest` runs, `jsdom` simulates the browser, Testing Library interacts, `msw` answers |

## Why these choices

| Choice | Reason |
|---|---|
| TanStack Query over `useEffect` + `useState` | Cache, loading, errors and refetch already handled |
| Zustand over a Context | Little code, targeted renders, readable outside React |
| Axios over `fetch` | Interceptors, and HTTP errors rejected by default |
| shadcn/ui over a closed library | The code is in the project, so it can be read and changed |

## Adding a dependency

```bash
npm install <package>       # runtime
npm install -D <package>    # development
```

One commit per dependency, then a line on this page.

## Development dependencies

Used to build and check the project, not shipped to users.

### Build and typing

| Package | Version | Role |
|---|---|---|
| `vite` | ^8.4.0 | Dev server, proxy and build |
| `@vitejs/plugin-react` | ^6.3.0 | React support and fast refresh |
| `@vitejs/devtools` | ^0.8.3 | Vite inspection tools, enabled in development (`vite.config.ts`) |
| `@vitejs/devtools-vite` | ^0.8.3 | Vite panel of those tools |
| `@vitejs/devtools-rolldown` | ^0.8.3 | Rolldown panel (Vite's bundler) |
| `typescript` | ~6.0.3 | Static type checking |
| `@types/react`, `@types/react-dom` | ^19.3.0 | React types |
| `@types/node` | ^26.6.6 | Node.js types for configuration files |

> The specification mentioned Vite 6; Vite 8 was kept (see `.claude/decisions.md`).

### Code quality

| Package | Version | Role |
|---|---|---|
| `eslint` | ^10.15.0 | Static analysis |
| `@eslint/js` | ^10.0.1 | Recommended JavaScript rules |
| `typescript-eslint` | ^8.73.0 | TypeScript rules |
| `eslint-plugin-react-hooks` | ^7.1.1 | Enforces the rules of hooks |
| `eslint-plugin-react-refresh` | ^0.5.8 | Keeps hot reload working |
| `globals` | ^17.14.0 | List of browser global variables |

### Testing

| Package | Version | Role |
|---|---|---|
| `vitest` | ^5.1.2 | Test runner integrated with Vite |
| `@vitest/coverage-v8` | ^5.1.2 | Coverage report |
| `jsdom` | ^31.0.1 | Simulated DOM in Node.js |
| `@testing-library/react` | ^16.3.3 | Render and query components as a user would |
| `@testing-library/user-event` | ^14.6.13 | Realistic clicks and typing |
| `@testing-library/jest-dom` | ^8.0.0 | Assertions such as `toBeInTheDocument()` |
| `msw` | ^3.0.8 | Intercepts HTTP requests: no backend needed |
