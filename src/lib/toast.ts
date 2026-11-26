/**
 * Toast notification wrapper.
 *
 * WHY a wrapper instead of importing react-hot-toast directly?
 * Wrapping the notification library in one module means the rest of the
 * codebase is decoupled from the specific library. If react-hot-toast needs
 * to be replaced (e.g. with Sonner), only this file changes -- every import
 * site stays the same.
 *
 * Usage rule: only components and hooks use toast.
 * Services are UI-agnostic; they never import this module. Errors from
 * services surface as AppError; the calling component or the global mutation
 * handler in queryClient.ts decides how to present them.
 */

import hotToast from 'react-hot-toast'

/**
 * Application toast API.
 *
 * Four severity levels match the most common notification scenarios:
 * - `success` -- mutation completed successfully
 * - `error`   -- AppError of kind FORBIDDEN, SERVER, NETWORK
 * - `info`    -- neutral feedback (e.g. "copied to clipboard")
 * - `loading` -- long-running operation feedback (returns a toast id for later dismiss)
 *
 * @example
 *   toast.success('Category created')
 *   toast.error('You do not have permission to perform this action')
 *   const id = toast.loading('Saving...')
 *   toast.dismiss(id)
 */
export const toast = {
  /**
   * Show a green success notification.
   * @param message - User-facing success message
   */
  success: (message: string): void => {
    hotToast.success(message)
  },

  /**
   * Show a red error notification.
   * @param message - User-facing error message
   */
  error: (message: string): void => {
    hotToast.error(message)
  },

  /**
   * Show a neutral info notification.
   * @param message - User-facing informational message
   */
  info: (message: string): void => {
    hotToast(message)
  },

  /**
   * Show a loading spinner toast. Returns the toast ID so the caller can
   * dismiss it when the operation completes.
   *
   * @param message - User-facing loading message
   * @returns Toast ID string -- pass to toast.dismiss()
   */
  loading: (message: string): string => hotToast.loading(message),

  /**
   * Dismiss a specific toast by ID, or all toasts if no ID is given.
   * @param id - Toast ID returned by toast.loading(), or undefined to dismiss all
   */
  dismiss: (id?: string): void => {
    hotToast.dismiss(id)
  },
} as const
