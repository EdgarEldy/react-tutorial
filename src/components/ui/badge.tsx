/**
 * Badge component -- small inline status indicator.
 *
 * WHY a Badge instead of coloured text?
 * Badges communicate status visually (enabled/disabled, locked, order status)
 * with a consistent pill shape and colour. Using design-token colours means
 * dark mode and theme changes apply automatically.
 *
 * Used in: ProfilePage (user status), UsersPage (account_locked, enabled),
 * OrdersPage (order status), ProductDetailPage (active badge).
 */

// badgeVariants is a non-component export used for extending styles elsewhere;
// disabling the fast-refresh rule is intentional for this shared primitive.
/* eslint-disable react-refresh/only-export-components */

import { type VariantProps, cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/**
 * Style variants defined with class-variance-authority.
 *
 * WHY cva?
 * cva generates type-safe variant props. Callers receive TypeScript errors if
 * they pass an unknown variant name. The base styles apply to every badge; the
 * variant object provides the colour overrides.
 */
const badgeVariants = cva(
  // Base styles shared by every badge variant
  'inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80',
        secondary:
          'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
        destructive:
          'border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80',
        outline: 'text-foreground',
        // Success variant for "active / enabled" states
        success:
          'border-transparent bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
        // Warning variant for "pending" states
        warning:
          'border-transparent bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

/**
 * Small pill-shaped status indicator.
 *
 * @param props - HTML div props plus a `variant` prop for colour
 * @returns Styled inline badge element
 *
 * @example
 *   <Badge variant="success">Active</Badge>
 *   <Badge variant="destructive">Locked</Badge>
 */
function Badge({ className, variant, ...props }: BadgeProps): React.JSX.Element {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
