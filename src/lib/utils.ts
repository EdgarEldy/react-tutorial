/**
 * Shared utility functions.
 *
 * WHY a utils module instead of inline helpers?
 * `cn()` and `formatMoney()` are used throughout the entire codebase. Defining
 * them in one place and importing them avoids subtle inconsistencies (e.g. one
 * component using a different currency locale) and makes the behaviour easy
 * to change in one place.
 */

import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Merge Tailwind CSS class names intelligently.
 *
 * WHY `clsx` + `tailwind-merge` instead of template literals?
 * Template literals like `${baseClass} ${conditionalClass}` can produce
 * conflicting Tailwind classes (e.g. `bg-red-500 bg-blue-500`) where both
 * apply and the last one "wins" only by specificity luck. `tailwind-merge`
 * resolves conflicts by keeping only the last value for each Tailwind utility
 * group. `clsx` handles the conditional object/array syntax that makes
 * combining many classes readable.
 *
 * This is the standard shadcn/ui `cn()` utility.
 *
 * @param inputs - Any combination of class name strings, objects or arrays
 * @returns Merged, deduplicated class string safe for Tailwind
 *
 * @example
 *   cn('px-4 py-2', isActive && 'bg-primary text-primary-foreground')
 *   // -> 'px-4 py-2 bg-primary text-primary-foreground'  (when isActive)
 *   // -> 'px-4 py-2'                                      (when !isActive)
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

/**
 * Format a numeric amount as a locale-aware currency string.
 *
 * WHY a wrapper instead of `toLocaleString` inline?
 * Keeping the locale and currency in one place means the entire app uses
 * consistent formatting. Fields like `unit_price`, `total_amount`, `subtotal`
 * and `total` are all displayed through this function.
 *
 * The backend stores monetary values as plain numbers (e.g. 29.99). The
 * currency is EUR by default -- change the constant here to update the whole
 * app.
 *
 * @param amount - Numeric monetary value from the API (e.g. `unit_price`)
 * @param currency - ISO 4217 currency code (default 'EUR')
 * @param locale - BCP 47 locale string (default 'en-US')
 * @returns Formatted string, e.g. '€29.99' or '$1,234.00'
 *
 * @example
 *   formatMoney(29.99)        // '€29.99'
 *   formatMoney(1200, 'USD')  // '$1,200.00'
 */
export function formatMoney(
  amount: number,
  currency = 'EUR',
  locale = 'en-US',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    // Always show exactly 2 decimal places for monetary values
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}
