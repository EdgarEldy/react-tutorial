/**
 * Label primitive -- shadcn/ui accessible form label.
 *
 * WHY Radix UI Label instead of a plain <label>?
 * @radix-ui/react-label associates itself with the nearest form control using
 * the htmlFor / id pairing, the same as a native label. The benefit is that it
 * also handles pointer events correctly when the label is inside a disabled
 * field wrapper (it suppresses the click so the cursor does not change to 'default').
 *
 * This component is used by the Form primitive (form.tsx) so form authors
 * do not import it directly -- they use <FormLabel> which wraps it.
 */

import * as React from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'
import { cn } from '@/lib/utils'

/**
 * Accessible form label built on Radix UI's Label primitive.
 *
 * WHY forward the ref?
 * Some test utilities (and React Hook Form) locate the label via its ref.
 * Always forwarding keeps the component usable in those contexts.
 *
 * @param props - All Radix Label props plus optional className
 * @returns Styled label element
 */
const Label = React.forwardRef<
  React.ComponentRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn(
      // Small, medium-weight label text above each form field
      'text-sm font-medium leading-none',
      // Dim the label when its associated input is disabled
      'peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
      className,
    )}
    {...props}
  />
))
Label.displayName = LabelPrimitive.Root.displayName

export { Label }
