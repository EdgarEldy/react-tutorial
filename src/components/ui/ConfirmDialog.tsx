/**
 * ConfirmDialog component -- a reusable confirmation modal.
 *
 * WHY a shared ConfirmDialog instead of inline per feature?
 * Every destructive action (delete category, delete user, lock account) needs
 * the same confirmation pattern: a dialog with a title, a description, a
 * Cancel button and a Confirm (destructive) button. Sharing one component
 * avoids repeating the Dialog boilerplate and ensures consistent behaviour
 * and styling across all features.
 *
 * The dialog is controlled externally (open/onClose props) so the parent
 * component can coordinate its state with the mutation lifecycle.
 */

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

/** Props for ConfirmDialog. */
interface ConfirmDialogProps {
  /** Whether the dialog is currently open. */
  open: boolean
  /** Called when the dialog should close (Cancel button or Escape key). */
  onClose: () => void
  /** Called when the user confirms the action. */
  onConfirm: () => void
  /** Dialog heading, e.g. 'Delete category'. */
  title: string
  /** Explanatory text shown below the title. */
  description: string
  /** Label for the confirm button. Defaults to 'Confirm'. */
  confirmLabel?: string
  /**
   * When true, the confirm button is shown as a destructive (red) action.
   * Defaults to true because most confirmations protect a destructive action.
   */
  destructive?: boolean
  /**
   * When true, the confirm button shows a loading state and all buttons are
   * disabled. Set this to `mutation.isPending` to prevent double-submission.
   */
  isPending?: boolean
}

/**
 * A reusable confirmation dialog for destructive actions.
 *
 * Usage:
 *   const [open, setOpen] = useState(false)
 *   <ConfirmDialog
 *     open={open}
 *     onClose={() => setOpen(false)}
 *     onConfirm={() => deleteMutation.mutate(id)}
 *     title="Delete category"
 *     description="This action cannot be undone."
 *     isPending={deleteMutation.isPending}
 *   />
 *
 * @param props - ConfirmDialogProps
 * @returns {JSX.Element} Confirmation dialog
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
  isPending = false,
}: ConfirmDialogProps): JSX.Element {
  return (
    // onOpenChange is called when the user presses Escape or clicks the overlay.
    // We treat both as a cancellation and call onClose.
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            // Disable during pending mutation so the user cannot cancel while
            // the action is in-flight (would leave state in an unknown position).
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            onClick={onConfirm}
            // isPending is used to disable + show visual loading state so the
            // user knows something is happening and cannot click again.
            disabled={isPending}
          >
            {isPending ? 'Please wait...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
