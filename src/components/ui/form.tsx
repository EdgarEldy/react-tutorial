/**
 * Form primitives -- shadcn/ui wrappers around react-hook-form's context.
 *
 * WHY these wrapper components instead of using react-hook-form directly?
 * React Hook Form's FormProvider, Controller, and useFormContext are powerful
 * but verbose. These wrappers:
 *   1. Connect the accessibility id chain (FormItem id -> FormControl id ->
 *      FormMessage aria-describedby) so screen readers announce errors.
 *   2. Apply the project's spacing and colour tokens for labels and messages.
 *   3. Remove boilerplate: form authors write <FormField> instead of
 *      <Controller render={...} control={...}>.
 *
 * Usage pattern (all auth forms follow this):
 *   <Form {...form}>
 *     <form onSubmit={...}>
 *       <FormField
 *         control={form.control}
 *         name="email"
 *         render={({ field }) => (
 *           <FormItem>
 *             <FormLabel>Email</FormLabel>
 *             <FormControl><Input {...field} /></FormControl>
 *             <FormMessage />
 *           </FormItem>
 *         )}
 *       />
 *     </form>
 *   </Form>
 */

// useFormField is a hook exported alongside components; fast-refresh does not
// apply to files that mix hooks and components. This is a known shadcn pattern.
/* eslint-disable react-refresh/only-export-components */

import * as React from 'react'
import {
  Controller,
  FormProvider,
  useFormContext,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
} from 'react-hook-form'
import { Slot } from '@radix-ui/react-slot'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

// ---------------------------------------------------------------------------
// Form -- re-export FormProvider under the name 'Form' for readability.
// Calling <Form {...form}> spreads the return value of useForm() as the
// context, making form.control, form.formState, etc. available to all
// descendants via useFormContext().
// ---------------------------------------------------------------------------

/** Wraps react-hook-form's FormProvider. Spread the useForm() return value as props. */
const Form = FormProvider

// ---------------------------------------------------------------------------
// FormField -- wraps react-hook-form's Controller.
// Controller handles the name -> value -> onChange -> onBlur wiring so the
// caller only receives the clean `field` object.
// ---------------------------------------------------------------------------

/** Context shape provided to each FormField's render prop and to useFormField(). */
type FormFieldContextValue<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> = {
  name: TName
}

const FormFieldContext = React.createContext<FormFieldContextValue>(
  {} as FormFieldContextValue,
)

/**
 * Wraps react-hook-form's Controller and injects the field name into context
 * so FormMessage can read the error without needing the name prop.
 *
 * @param props - All react-hook-form Controller props
 * @returns Rendered field via the render prop
 */
function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({ ...props }: ControllerProps<TFieldValues, TName>): React.JSX.Element {
  return (
    <FormFieldContext.Provider value={{ name: props.name }}>
      <Controller {...props} />
    </FormFieldContext.Provider>
  )
}

// ---------------------------------------------------------------------------
// useFormField -- internal hook that reads the context set by FormField and
// FormItem to provide the id, name, and error state to child primitives.
// ---------------------------------------------------------------------------

/** Internal hook used by FormLabel, FormControl, and FormMessage. */
function useFormField(): {
  id: string
  name: string
  formItemId: string
  formDescriptionId: string
  formMessageId: string
  invalid: boolean
  isDirty: boolean
  isTouched: boolean
  isValidating: boolean
  error?: { message?: string }
} {
  const fieldContext = React.useContext(FormFieldContext)
  const itemContext = React.useContext(FormItemContext)
  const { getFieldState, formState } = useFormContext()

  const fieldState = getFieldState(fieldContext.name, formState)

  if (!fieldContext) {
    throw new Error('useFormField must be used within a <FormField>.')
  }

  const { id } = itemContext

  return {
    id,
    name: fieldContext.name,
    formItemId: `${id}-form-item`,
    formDescriptionId: `${id}-form-item-description`,
    formMessageId: `${id}-form-item-message`,
    ...fieldState,
  }
}

// ---------------------------------------------------------------------------
// FormItem -- wraps a label + control + message group.
// Provides the auto-generated `id` that links label, control and message.
// ---------------------------------------------------------------------------

type FormItemContextValue = { id: string }

const FormItemContext = React.createContext<FormItemContextValue>(
  {} as FormItemContextValue,
)

/**
 * Wraps a label + control + message group and generates an accessible id.
 *
 * WHY generate an id here?
 * React Hook Form's field names may contain dots (nested fields like "address.city").
 * A generated UUID is a safe, unique DOM id; using the field name directly as
 * an id would produce invalid HTML when names contain dots.
 */
const FormItem = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    // Stable id for this FormItem; connects label htmlFor, input id, and aria-describedby.
    const id = React.useId()

    return (
      <FormItemContext.Provider value={{ id }}>
        <div ref={ref} className={cn('space-y-2', className)} {...props} />
      </FormItemContext.Provider>
    )
  },
)
FormItem.displayName = 'FormItem'

// ---------------------------------------------------------------------------
// FormLabel -- label associated with the nearest FormItem's control.
// ---------------------------------------------------------------------------

/**
 * Renders a Label that is accessibility-linked to the nearest FormItem's input.
 * Applies a destructive colour when the field has an error.
 */
const FormLabel = React.forwardRef<
  React.ComponentRef<typeof Label>,
  React.ComponentPropsWithoutRef<typeof Label>
>(({ className, ...props }, ref) => {
  const { error, formItemId } = useFormField()

  return (
    <Label
      ref={ref}
      // Link to the input via htmlFor so clicking the label focuses the input
      className={cn(error && 'text-destructive', className)}
      htmlFor={formItemId}
      {...props}
    />
  )
})
FormLabel.displayName = 'FormLabel'

// ---------------------------------------------------------------------------
// FormControl -- wraps the actual input and injects the id + aria attributes.
// ---------------------------------------------------------------------------

/**
 * Wraps an Input (or any form control) and injects the id plus aria-invalid
 * and aria-describedby for screen-reader accessibility.
 *
 * WHY Radix Slot instead of a div?
 * Slot merges its props onto the first child element. This means the `id`,
 * `aria-invalid`, and `aria-describedby` are set directly on the <input>,
 * which is required for the <label htmlFor={id}> association to work.
 * A wrapping <div> with the id would not connect the label to the input.
 */
const FormControl = React.forwardRef<
  React.ComponentRef<typeof Slot>,
  React.ComponentPropsWithoutRef<typeof Slot>
>(({ ...props }, ref) => {
  const { error, formItemId, formDescriptionId, formMessageId } = useFormField()

  return (
    <Slot
      ref={ref}
      id={formItemId}
      // aria-invalid signals the error state to assistive technologies
      aria-invalid={!!error}
      // aria-describedby links to the description and error message elements
      aria-describedby={
        error ? `${formDescriptionId} ${formMessageId}` : formDescriptionId
      }
      {...props}
    />
  )
})
FormControl.displayName = 'FormControl'

// ---------------------------------------------------------------------------
// FormDescription -- optional helper text below the input.
// ---------------------------------------------------------------------------

/** Optional descriptive text below a form field, linked via aria-describedby. */
const FormDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => {
  const { formDescriptionId } = useFormField()

  return (
    <p
      ref={ref}
      id={formDescriptionId}
      className={cn('text-[0.8rem] text-muted-foreground', className)}
      {...props}
    />
  )
})
FormDescription.displayName = 'FormDescription'

// ---------------------------------------------------------------------------
// FormMessage -- validation error message.
// ---------------------------------------------------------------------------

/**
 * Displays the validation error message for the nearest FormField.
 *
 * WHY read the error from context instead of a prop?
 * React Hook Form's errors are stored in formState.errors keyed by field name.
 * useFormField() reads that key automatically, so form authors never need to
 * pass the error message manually -- it appears just by rendering <FormMessage />.
 */
const FormMessage = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, ...props }, ref) => {
  const { error, formMessageId } = useFormField()
  // Prefer the runtime error; fall back to children for static messages.
  const body = error ? String(error?.message ?? '') : children

  if (!body) {
    return null
  }

  return (
    <p
      ref={ref}
      id={formMessageId}
      className={cn('text-[0.8rem] font-medium text-destructive', className)}
      {...props}
    >
      {body}
    </p>
  )
})
FormMessage.displayName = 'FormMessage'

export {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  useFormField,
}
