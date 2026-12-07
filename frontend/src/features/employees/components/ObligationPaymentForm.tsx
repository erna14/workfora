import { Button, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { fieldError } from '@/utils/fieldError'
import { obligationPaymentSchema, type ObligationPaymentFormValues } from '../schemas'
import classes from './EmployeeForm.module.css'

interface ObligationPaymentFormProps {
  currency: string
  remainingBalance: number
  onSubmit: (values: ObligationPaymentFormValues) => Promise<void>
  onCancel: () => void
}

export function ObligationPaymentForm({
  currency,
  remainingBalance,
  onSubmit,
  onCancel,
}: ObligationPaymentFormProps) {
  const form = useForm({
    defaultValues: {
      amount: '',
      paymentDate: new Date().toISOString().slice(0, 10),
    } satisfies ObligationPaymentFormValues,
    validators: { onSubmit: obligationPaymentSchema },
    onSubmit: async ({ value }) => {
      if (Number(value.amount) > remainingBalance) {
        return
      }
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
        Remaining balance is {formatObligationMoney(remainingBalance, currency)}. A payment cannot exceed it.
      </p>
      <div className={classes.body}>
        <div className={classes.grid}>
          <form.Field name="amount">
            {(field) => (
              <TextInput
                label="Amount"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={
                  fieldError(field.state.meta.errors) ||
                  (field.state.value && Number(field.state.value) > remainingBalance
                    ? 'Payment cannot exceed the remaining balance'
                    : undefined)
                }
              />
            )}
          </form.Field>
          <form.Field name="paymentDate">
            {(field) => (
              <TextInput
                type="date"
                label="Payment date"
                required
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
              Record payment
            </Button>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}

export function formatObligationMoney(amount: number, currency: string) {
  if (/^[A-Z]{3}$/.test(currency)) {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount)
  }
  return `${amount.toFixed(2)} ${currency}`
}
