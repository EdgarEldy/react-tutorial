/**
 * Button component -- shadcn/ui primitive.
 *
 * WHY shadcn/ui instead of a custom button?
 * shadcn/ui components are copy-paste components built on accessible Radix UI
 * primitives. They are styled with Tailwind CSS variables from index.css so
 * they respond to the light/dark theme automatically.
 *
 * The `asChild` prop (from @radix-ui/react-slot) lets this component delegate
 * rendering to its child element. This is useful for making links look like
 * buttons: <Button asChild><Link to="/foo">Go</Link></Button> renders an <a>
 * with all the button styles instead of a button wrapping a link.
 */

import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '@/lib/utils'

/**
 * Button variant definitions using class-variance-authority (CVA).
 *
 * CVA generates a typed function that accepts variant keys and returns the
 * correct class string. This is safer than string interpolation because
 * TypeScript knows which variant values are valid.
 */
const buttonVariants = cva(
  // Base styles applied to all button variants
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90',
        destructive:
          'bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90',
        outline:
          'border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground',
        secondary: 'bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-10 rounded-md px-8',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

/** Props for the Button component, extending native button HTML attributes. */
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /**
   * When true, the Button renders as its child element (via Radix Slot).
   * Use this to render a link that looks like a button:
   *   <Button asChild><a href="/foo">Go</a></Button>
   */
  asChild?: boolean
}

/**
 * Accessible, styleable button component.
 *
 * @param props.variant - Visual style: default, destructive, outline, secondary, ghost, link
 * @param props.size - Size: default (h-9), sm, lg, icon (square)
 * @param props.asChild - When true, renders as the child element via Radix Slot
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    // Slot renders the child element and forwards all props to it.
    // A regular HTMLButtonElement is rendered when asChild is false.
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  },
)
Button.displayName = 'Button'

// buttonVariants is a utility function, not a component, but it must be
// exported alongside Button for use in other components (e.g. NavLink styling).
// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants }
