import { Button, Group, Select, Stack, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { fieldError } from '@/utils/fieldError'
import { salaryStructureSchema, type SalaryStructureFormValues } from '../schemas'
import { CURRENCY_OPTIONS } from '../utils'

interface SalaryStructureFormProps {
  defaultCurrency: string
  onSubmit: (values: SalaryStructureFormValues) => Promise<void>
  onCancel: () => void
}

export function SalaryStructureForm({ defaultCurrency, onSubmit, onCancel }: SalaryStructureFormProps) {
  const currency = /^[A-Z]{3}$/.test(defaultCurrency) ? defaultCurrency : 'USD'
  const currencies = CURRENCY_OPTIONS.includes(currency) ? CURRENCY_OPTIONS : [currency, ...CURRENCY_OPTIONS]
  const form = useForm({
    defaultValues: {
      name: '',
      currency,
      description: '',
    },
    validators: { onSubmit: salaryStructureSchema },
    onSubmit: async ({ value }) => {
      await onSubmit(salaryStructureSchema.parse(value))
    },
  })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <Stack gap="md">
        <form.Field name="name">
          {(field) => (
            <TextInput
              label="Name"
              required
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="currency">
          {(field) => (
            <Select
              label="Currency"
              required
              data={currencies.map((code) => ({ value: code, label: code }))}
              value={field.state.value}
              allowDeselect={false}
              onChange={(value) => field.handleChange(value ?? currency)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="description">
          {(field) => (
            <Textarea
              label="Description"
              minRows={3}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button type="submit" loading={isSubmitting}>
                Create structure
              </Button>
            )}
          </form.Subscribe>
        </Group>
      </Stack>
    </form>
  )
}
