/**
 * Input primitive -- shadcn/ui standard text input.
 *
 * WHY a wrapper instead of using <input> directly?
 * This component applies the project's design tokens (border-input, ring,
 * focus-visible ring) consistently across every form in the app. Changing the
 * base style here updates every field at once.
 *
 * The `cn` utility merges Tailwind classes so callers can extend the styling
 * without overriding the base. The `className="w-full"` convention expected
 * by CLAUDE.md works because cn() handles duplicate classes correctly.
 */

import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.ComponentProps<'input'> {}

/**
 * Styled HTML input element that applies the project's form design tokens.
 *
 * WHY forward the ref?
 * React Hook Form calls ref() internally to register the DOM element.
 * Without forwardRef the library cannot attach validation and the field value
 * will never be captured.
 *
 * @param props - All standard HTML input attributes plus an optional className
 * @returns Styled input element
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          // Base layout and typography
          'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm',
          // Placeholder colour
          'placeholder:text-muted-foreground',
          // Focus ring: visible only during keyboard navigation (focus-visible)
          // so mouse clicks do not show the ring
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          // Disabled state
          'disabled:cursor-not-allowed disabled:opacity-50',
          // Mobile: prevent iOS from zooming when tapping a small input
          'md:text-sm',
          // File input resets the button padding inherited from the browser UA stylesheet
          'file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground',
          className,
        )}
        ref={ref}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'

export { Input }
