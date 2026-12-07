import { Button, Group, NumberInput, Select, Stack, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { fieldError } from '@/utils/fieldError'
import { salaryComponentSchema, type SalaryComponentFormValues } from '../schemas'
import type { SalaryComponentType } from '../types'

interface SalaryComponentFormProps {
  nextSortOrder: number
  onSubmit: (values: SalaryComponentFormValues) => Promise<void>
  onCancel: () => void
}

function asNumber(value: string | number): number | null {
  if (value === '') return null
  const amount = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(amount) ? amount : null
}

export function SalaryComponentForm({ nextSortOrder, onSubmit, onCancel }: SalaryComponentFormProps) {
  const form = useForm({
    defaultValues: {
      name: '',
      componentType: 'EARNING' as SalaryComponentType,
      method: 'FIXED' as 'FIXED' | 'PERCENTAGE',
      amount: null as number | null,
      percentage: null as number | null,
      sortOrder: nextSortOrder,
    },
    validators: { onSubmit: salaryComponentSchema },
    onSubmit: async ({ value }) => {
      const parsed = salaryComponentSchema.parse(value)
      await onSubmit({
        ...parsed,
        amount: parsed.method === 'FIXED' ? parsed.amount : null,
        percentage: parsed.method === 'PERCENTAGE' ? parsed.percentage : null,
      })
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
              label="Component name"
              required
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="componentType">
          {(field) => (
            <Select
              label="Type"
              allowDeselect={false}
              data={[
                { value: 'EARNING', label: 'Earning' },
                { value: 'DEDUCTION', label: 'Deduction' },
              ]}
              value={field.state.value}
              onChange={(value) => field.handleChange(value === 'DEDUCTION' ? 'DEDUCTION' : 'EARNING')}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="method">
          {(field) => (
            <Select
              label="Calculation"
              description="A component uses one method. Percentage is calculated from basic salary."
              allowDeselect={false}
              data={[
                { value: 'FIXED', label: 'Fixed amount' },
                { value: 'PERCENTAGE', label: 'Percentage of basic salary' },
              ]}
              value={field.state.value}
              onChange={(value) => {
                const method = value === 'PERCENTAGE' ? 'PERCENTAGE' : 'FIXED'
                field.handleChange(method)
                if (method === 'FIXED') form.setFieldValue('percentage', null)
                else form.setFieldValue('amount', null)
              }}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.values.method}>
          {(method) =>
            method === 'PERCENTAGE' ? (
              <form.Field name="percentage">
                {(field) => (
                  <NumberInput
                    label="Percentage"
                    required
                    min={0}
                    max={100}
                    decimalScale={4}
                    suffix="%"
                    value={field.state.value ?? ''}
                    onBlur={field.handleBlur}
                    onChange={(value) => field.handleChange(asNumber(value))}
                    error={fieldError(field.state.meta.errors)}
                  />
                )}
              </form.Field>
            ) : (
              <form.Field name="amount">
                {(field) => (
                  <NumberInput
                    label="Amount"
                    required
                    min={0}
                    decimalScale={2}
                    fixedDecimalScale
                    value={field.state.value ?? ''}
                    onBlur={field.handleBlur}
                    onChange={(value) => field.handleChange(asNumber(value))}
                    error={fieldError(field.state.meta.errors)}
                  />
                )}
              </form.Field>
            )
          }
        </form.Subscribe>
        <form.Field name="sortOrder">
          {(field) => (
            <NumberInput
              label="Sort order"
              description="Lower numbers are calculated and shown first."
              min={0}
              allowDecimal={false}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(value) => field.handleChange(asNumber(value) ?? 0)}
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
                Add component
              </Button>
            )}
          </form.Subscribe>
        </Group>
      </Stack>
    </form>
  )
}
