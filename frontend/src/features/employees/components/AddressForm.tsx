import { Button, Checkbox, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { fieldError } from '@/utils/fieldError'
import { addressFormSchema, type AddressFormValues } from '../schemas'
import type { EmployeeAddress } from '../types'
import classes from './EmployeeForm.module.css'

interface AddressFormProps {
  address?: EmployeeAddress
  submitLabel: string
  onSubmit: (values: AddressFormValues) => Promise<void>
  onCancel: () => void
}

function toValues(address?: EmployeeAddress): AddressFormValues {
  return {
    line1: address?.line1 ?? '',
    line2: address?.line2 ?? '',
    city: address?.city ?? '',
    region: address?.region ?? '',
    postalCode: address?.postalCode ?? '',
    country: address?.country ?? '',
    primary: address?.primary ?? true,
  }
}

export function AddressForm({ address, submitLabel, onSubmit, onCancel }: AddressFormProps) {
  const form = useForm({
    defaultValues: toValues(address),
    validators: { onSubmit: addressFormSchema },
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
      <p className={classes.hint}>This address is stored on the employee and does not change their work location.</p>
      <div className={classes.body}>
        <div className={classes.grid}>
          <form.Field name="line1">
            {(field) => (
              <TextInput
                className={classes.full}
                label="Address line 1"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="line2">
            {(field) => (
              <TextInput
                className={classes.full}
                label="Address line 2"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="city">
            {(field) => (
              <TextInput
                label="City"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="region">
            {(field) => (
              <TextInput
                label="Region"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="postalCode">
            {(field) => (
              <TextInput
                label="Postal code"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="country">
            {(field) => (
              <TextInput
                label="Country"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="primary">
            {(field) => (
              <Checkbox
                className={classes.full}
                label="Primary address"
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
