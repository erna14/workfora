import { Button, Select, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { fieldError } from '@/utils/fieldError'
import { obligationFormSchema, type ObligationFormValues } from '../schemas'
import type { EmployeeObligation } from '../types'
import classes from './EmployeeForm.module.css'

const TYPE_OPTIONS = [
  { value: 'LOAN', label: 'Loan' },
  { value: 'SALARY_ADVANCE', label: 'Salary advance' },
  { value: 'OTHER_DEDUCTION', label: 'Other deduction' },
]

interface ObligationFormProps {
  obligation?: EmployeeObligation
  submitLabel: string
  onSubmit: (values: ObligationFormValues) => Promise<void>
  onCancel: () => void
}

export function ObligationForm({ obligation, submitLabel, onSubmit, onCancel }: ObligationFormProps) {
  const locked = Boolean(obligation?.hasPayments)
  const form = useForm({
    defaultValues: {
      obligationType: obligation?.obligationType ?? 'LOAN',
      name: obligation?.name ?? '',
      notes: obligation?.notes ?? '',
      originalAmount: obligation ? String(obligation.originalAmount) : '',
      currency: obligation?.currency ?? 'EUR',
      monthlyDeductionAmount: obligation ? String(obligation.monthlyDeductionAmount) : '',
      deductionPriority: String(obligation?.deductionPriority ?? 0),
      startDate: obligation?.startDate ?? '',
      endDate: obligation?.endDate ?? '',
    } satisfies ObligationFormValues,
    validators: { onSubmit: obligationFormSchema },
    onSubmit: async ({ value }) => {
      await onSubmit(value)
    },
  })

  return (
    <form
      className={classes.form}
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <p className={classes.hint}>
        {locked
          ? 'Type, original amount, and currency stay fixed after the first payment. The remaining balance changes only when a payment is recorded.'
          : 'The remaining balance starts at the original amount. Record a payment to reduce it.'}
      </p>
      <div className={classes.body}>
        <div className={classes.grid}>
          <form.Field name="name">
            {(field) => (
              <TextInput
                className={classes.full}
                label="Name"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="obligationType">
            {(field) => (
              <Select
                label="Type"
                required
                data={TYPE_OPTIONS}
                disabled={locked}
                value={field.state.value}
                onChange={(value) => field.handleChange((value as ObligationFormValues['obligationType']) ?? 'LOAN')}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="currency">
            {(field) => (
              <TextInput
                label="Currency"
                required
                maxLength={3}
                disabled={locked}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value.toUpperCase())}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="originalAmount">
            {(field) => (
              <TextInput
                label="Original amount"
                required
                disabled={locked}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="monthlyDeductionAmount">
            {(field) => (
              <TextInput
                label="Monthly deduction"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="deductionPriority">
            {(field) => (
              <TextInput
                label="Priority"
                description="Lower numbers are deducted first"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="startDate">
            {(field) => (
              <TextInput
                type="date"
                label="Start date"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="endDate">
            {(field) => (
              <TextInput
                type="date"
                label="End date"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="notes">
            {(field) => (
              <Textarea
                className={classes.full}
                label="Notes"
                minRows={2}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
        </div>
      </div>
      <div className={classes.footer}>
        <Button variant="default" onClick={onCancel}>
          Cancel
        </Button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" loading={isSubmitting}>
              {submitLabel}
            </Button>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
