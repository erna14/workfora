import { Button, Checkbox, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { fieldError } from '@/utils/fieldError'
import { bankAccountFormSchema, type BankAccountFormValues } from '../schemas'
import type { EmployeeBankAccount } from '../types'
import classes from './EmployeeForm.module.css'

interface BankAccountFormProps {
  account?: EmployeeBankAccount
  hasActivePrimary: boolean
  submitLabel: string
  onSubmit: (values: BankAccountFormValues) => Promise<void>
  onCancel: () => void
}

export function BankAccountForm({
  account,
  hasActivePrimary,
  submitLabel,
  onSubmit,
  onCancel,
}: BankAccountFormProps) {
  const form = useForm({
    defaultValues: {
      bankName: account?.bankName ?? '',
      accountHolder: account?.accountHolder ?? '',
      accountNumber: '',
      currency: account?.currency ?? 'EUR',
      primary: account?.primary ?? !hasActivePrimary,
    } satisfies BankAccountFormValues,
    validators: { onSubmit: bankAccountFormSchema(!account) },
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
        {account
          ? `The saved number is shown as ${account.accountNumber}. Leave the account number blank to keep it.`
          : 'The account number is encrypted before it is saved. The profile shows only a masked number.'}
      </p>
      <div className={classes.body}>
        <div className={classes.grid}>
          <form.Field name="bankName">
            {(field) => (
              <TextInput
                label="Bank name"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="accountHolder">
            {(field) => (
              <TextInput
                label="Account holder"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="accountNumber">
            {(field) => (
              <TextInput
                className={classes.full}
                label="Account number"
                required={!account}
                autoComplete="off"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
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
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value.toUpperCase())}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="primary">
            {(field) => (
              <Checkbox
                className={classes.full}
                label="Primary account"
                checked={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.checked)}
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
