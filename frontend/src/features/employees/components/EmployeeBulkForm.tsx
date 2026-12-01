import { Button, Group, Select, Stack, Text, TextInput } from '@mantine/core'
import { useForm, useStore } from '@tanstack/react-form'
import { useMemo } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import {
  useDepartmentsQuery,
  useLocationsQuery,
  usePositionsQuery,
  useTeamsQuery,
} from '@/features/organization/hooks'
import { activeDepartmentOptions, activePositionOptions } from '@/features/organization/structure'
import { fieldError } from '@/utils/fieldError'
import { fullName } from '@/utils/format'
import { useEmployeesQuery } from '../hooks'
import { employeeBulkSchema, type EmployeeBulkValues } from '../schemas'

interface EmployeeBulkFormProps {
  count: number
  onSubmit: (values: EmployeeBulkValues) => Promise<void>
  onCancel: () => void
}

const KEEP = { value: '__keep__', label: 'No change' }

export function EmployeeBulkForm({ count, onSubmit, onCancel }: EmployeeBulkFormProps) {
  const organizationId = useAuth().user?.organizationId ?? null
  const departments = useDepartmentsQuery({ activeOnly: true })
  const positions = usePositionsQuery({ activeOnly: true })
  const teams = useTeamsQuery()
  const locations = useLocationsQuery()
  const managers = useEmployeesQuery({ page: 0, size: 100, status: 'ACTIVE' })

  const form = useForm({
    defaultValues: {
      departmentId: '__keep__',
      positionId: '__keep__',
      teamId: '__keep__',
      managerId: '__keep__',
      locationId: '__keep__',
      jobTitleMode: '__keep__' as EmployeeBulkValues['jobTitleMode'],
      jobTitle: '',
    },
    validators: {
      onSubmit: employeeBulkSchema,
    },
    onSubmit: async ({ value }) => {
      await onSubmit(value)
    },
  })

  const jobTitleMode = useStore(form.store, (state) => state.values.jobTitleMode)
  const departmentId = useStore(form.store, (state) => state.values.departmentId)

  const departmentOptions = useMemo(
    () => [KEEP, ...activeDepartmentOptions(departments.data?.data ?? [], organizationId)],
    [departments.data, organizationId],
  )

  const positionOptions = useMemo(() => {
    if (departmentId !== '__keep__') {
      return [KEEP, ...activePositionOptions(positions.data?.data ?? [], organizationId, departmentId)]
    }
    const all = (positions.data?.data ?? [])
      .filter((position) => position.organizationId === organizationId && position.status === 'ACTIVE')
      .map((position) => ({
        value: position.id,
        label: position.level ? `${position.title} · ${position.level}` : position.title,
      }))
    return [KEEP, ...all]
  }, [departmentId, organizationId, positions.data])

  const teamOptions = useMemo(
    () => [KEEP, ...(teams.data?.data ?? []).map((team) => ({ value: team.id, label: team.name }))],
    [teams.data],
  )

  const locationOptions = useMemo(
    () => [
      KEEP,
      ...(locations.data?.data ?? []).map((location) => ({ value: location.id, label: location.name })),
    ],
    [locations.data],
  )

  const managerOptions = useMemo(
    () => [
      KEEP,
      ...(managers.data?.data ?? []).map((employee) => ({
        value: employee.id,
        label: fullName(employee.firstName, employee.lastName),
      })),
    ],
    [managers.data],
  )

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          Changes apply to {count} selected {count === 1 ? 'employee' : 'employees'}. Names and employee IDs stay as
          they are.
        </Text>
        <form.Field name="departmentId">
          {(field) => (
            <Select
              label="Department"
              searchable
              data={departmentOptions}
              value={field.state.value}
              onChange={(value) => field.handleChange(value ?? '__keep__')}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="positionId">
          {(field) => (
            <Select
              label="Position"
              searchable
              data={positionOptions}
              value={field.state.value}
              onChange={(value) => field.handleChange(value ?? '__keep__')}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="teamId">
          {(field) => (
            <Select
              label="Team"
              searchable
              data={teamOptions}
              value={field.state.value}
              onChange={(value) => field.handleChange(value ?? '__keep__')}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="managerId">
          {(field) => (
            <Select
              label="Manager"
              searchable
              data={managerOptions}
              value={field.state.value}
              onChange={(value) => field.handleChange(value ?? '__keep__')}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="locationId">
          {(field) => (
            <Select
              label="Location"
              searchable
              data={locationOptions}
              value={field.state.value}
              onChange={(value) => field.handleChange(value ?? '__keep__')}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <form.Field name="jobTitleMode">
          {(field) => (
            <Select
              label="Job title"
              data={[
                { value: '__keep__', label: 'No change' },
                { value: 'set', label: 'Set job title' },
                { value: 'clear', label: 'Clear job title' },
              ]}
              value={field.state.value}
              onChange={(value) =>
                field.handleChange(value === 'set' || value === 'clear' ? value : '__keep__')
              }
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        {jobTitleMode === 'set' ? (
          <form.Field name="jobTitle">
            {(field) => (
              <TextInput
                label="New job title"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
        ) : null}
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button type="submit" loading={isSubmitting}>
                Apply changes
              </Button>
            )}
          </form.Subscribe>
        </Group>
      </Stack>
    </form>
  )
}
