import { Button, Group, NumberInput, Select, Stack, Text, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { useMemo, useState } from 'react'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fieldError } from '@/utils/fieldError'
import { useEmployeesQuery } from '@/features/employees/hooks'
import { employeeSalarySchema, type EmployeeSalaryFormValues } from '../schemas'
import type { SalaryStructure } from '../types'
import { formatPayrollAmount } from '../utils'

interface EmployeeSalaryFormProps {
  structures: SalaryStructure[]
  openEmployeeIds: ReadonlySet<string>
  initialEmployeeId?: string | null
  onSubmit: (values: EmployeeSalaryFormValues) => Promise<void>
  onCancel: () => void
}

function asNumber(value: string | number): number | null {
  if (value === '') return null
  const amount = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(amount) ? amount : null
}

export function EmployeeSalaryForm({
  structures,
  openEmployeeIds,
  initialEmployeeId,
  onSubmit,
  onCancel,
}: EmployeeSalaryFormProps) {
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const employees = useEmployeesQuery({ page: 0, size: 50, search: debouncedSearch, status: 'ACTIVE' })
  const form = useForm({
    defaultValues: {
      employeeId: initialEmployeeId ?? '',
      structureId: '',
      basicSalary: null as number | null,
      effectiveFrom: '',
    },
    validators: { onSubmit: employeeSalarySchema },
    onSubmit: async ({ value }) => {
      if (openEmployeeIds.has(value.employeeId)) return
      await onSubmit(employeeSalarySchema.parse(value))
    },
  })

  const options = useMemo(
    () =>
      (employees.data?.data ?? []).map((employee) => ({
        value: employee.id,
        label: `${employee.firstName} ${employee.lastName} · ${employee.employeeNumber}${employee.jobTitle ? ` · ${employee.jobTitle}` : ''}`,
      })),
    [employees.data],
  )

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <Stack gap="md">
        <form.Field name="employeeId">
          {(field) => {
            const blocked = openEmployeeIds.has(field.state.value)
            return (
              <Select
                label="Employee"
                description="Search by name, number, or email."
                required
                searchable
                data={options}
                value={field.state.value || null}
                searchValue={search}
                onSearchChange={setSearch}
                nothingFoundMessage={employees.isFetching ? 'Searching…' : 'No matching employees'}
                onChange={(value) => field.handleChange(value ?? '')}
                error={blocked ? 'This employee already has an open salary assignment.' : fieldError(field.state.meta.errors)}
              />
            )
          }}
        </form.Field>
        <form.Field name="structureId">
          {(field) => {
            const selected = structures.find((structure) => structure.id === field.state.value)
            return (
              <Stack gap={6}>
                <Select
                  label="Salary structure"
                  required
                  searchable
                  data={structures.map((structure) => ({
                    value: structure.id,
                    label: `${structure.name} · ${structure.currency}`,
                  }))}
                  value={field.state.value || null}
                  onChange={(value) => field.handleChange(value ?? '')}
                  error={fieldError(field.state.meta.errors)}
                />
                {selected ? (
                  <Text size="xs" c="dimmed">
                    Amounts for this assignment use {selected.currency}.
                    {selected.components.length === 0 ? ' This structure has no extra components yet.' : ` ${selected.components.length} component${selected.components.length === 1 ? '' : 's'} will be applied.`}
                  </Text>
                ) : null}
              </Stack>
            )
          }}
        </form.Field>
        <form.Subscribe selector={(state) => state.values.structureId}>
          {(structureId) => {
            const currency = structures.find((structure) => structure.id === structureId)?.currency
            return (
              <form.Field name="basicSalary">
                {(field) => (
                  <NumberInput
                    label="Basic salary"
                    description={currency ? `Stored in ${currency}.` : 'Choose a structure to see its currency.'}
                    required
                    min={0}
                    decimalScale={2}
                    fixedDecimalScale
                    prefix={currency ? undefined : undefined}
                    value={field.state.value ?? ''}
                    onBlur={field.handleBlur}
                    onChange={(value) => field.handleChange(asNumber(value) ?? Number.NaN)}
                    error={fieldError(field.state.meta.errors)}
                  />
                )}
              </form.Field>
            )
          }}
        </form.Subscribe>
        <form.Field name="effectiveFrom">
          {(field) => (
            <TextInput
              type="date"
              label="Effective from"
              description="The date this salary starts. Payroll still pays the full basic amount for each processed period. It does not prorate from this date."
              required
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.values}>
          {(values) => {
            const currency = structures.find((structure) => structure.id === values.structureId)?.currency
            return values.basicSalary != null && !Number.isNaN(values.basicSalary) ? (
              <Text size="sm">Basic salary: {formatPayrollAmount(values.basicSalary, currency)}</Text>
            ) : null
          }}
        </form.Subscribe>
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <form.Subscribe selector={(state) => ({ pending: state.isSubmitting, employeeId: state.values.employeeId })}>
            {({ pending, employeeId }) => (
              <Button type="submit" loading={pending} disabled={openEmployeeIds.has(employeeId)}>
                Assign salary
              </Button>
            )}
          </form.Subscribe>
        </Group>
      </Stack>
    </form>
  )
}
