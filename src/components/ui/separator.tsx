/**
 * Separator primitive -- shadcn/ui wrapper around @radix-ui/react-separator.
 *
 * WHY Radix UI Separator?
 * @radix-ui/react-separator renders an <hr> element with the correct
 * role="separator" aria attribute, making it accessible. It supports both
 * horizontal and vertical orientations via the same API.
 *
 * Used in ProfilePage to separate the account info section from the
 * roles/permissions section.
 */

import * as React from 'react'
import * as SeparatorPrimitive from '@radix-ui/react-separator'
import { cn } from '@/lib/utils'

/**
 * Renders a horizontal or vertical visual divider.
 *
 * @param props - Radix Separator props; `orientation` defaults to "horizontal"
 * @returns Styled separator element
 */
const Separator = React.forwardRef<
  React.ComponentRef<typeof SeparatorPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>
>(({ className, orientation = 'horizontal', decorative = true, ...props }, ref) => (
  <SeparatorPrimitive.Root
    ref={ref}
    // decorative=true means the separator is purely visual (no semantic meaning)
    decorative={decorative}
    orientation={orientation}
    className={cn(
      'shrink-0 bg-border',
      // Orientation-dependent sizing: horizontal -> full width, 1px tall; vertical -> 1px wide, full height
      orientation === 'horizontal' ? 'h-[1px] w-full' : 'h-full w-[1px]',
      className,
    )}
    {...props}
  />
))
Separator.displayName = SeparatorPrimitive.Root.displayName

export { Separator }
