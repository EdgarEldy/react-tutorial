/**
 * PasswordInput: an Input with an inline show/hide toggle button.
 *
 * WHY a dedicated component instead of inline state in each form?
 * Three pages need password visibility toggles (Login, Register, ResetPassword).
 * Extracting the toggle logic here avoids duplicating the Eye/EyeOff pattern
 * and ensures consistent styling and accessible aria-label across the app.
 */

import * as React from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { InputProps } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Omit 'type' because PasswordInput controls it internally (password vs text).
type PasswordInputProps = Omit<InputProps, 'type'>

/**
 * Password field with an inline Eye/EyeOff toggle button.
 *
 * The visibility state is managed internally so callers (pages, dialogs) do
 * not need any extra useState. It forwards the ref so React Hook Form can
 * register the underlying input element.
 *
 * @param props - All Input props except `type`; pass `className` for width overrides
 * @returns Password input with show/hide toggle button
 */
const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, ...props }, ref) => {
    const [show, setShow] = React.useState(false)

    return (
      // Relative container so the button can be positioned inside the field
      <div className="relative">
        <Input
          type={show ? 'text' : 'password'}
          // pr-10 reserves space for the toggle button so text never overlaps it
          className={cn('pr-10', className)}
          ref={ref}
          {...props}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          // Vertically centre the button inside the input height (h-9)
          className="absolute right-0 top-0 h-9 w-9 text-muted-foreground hover:text-foreground"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </Button>
      </div>
    )
  },
)
PasswordInput.displayName = 'PasswordInput'

export { PasswordInput }
