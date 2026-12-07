import { Button, Select, TextInput } from '@mantine/core'
import { useForm, useStore } from '@tanstack/react-form'
import { useEffect, type ReactNode } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import {
  useDepartmentsQuery,
  useLocationsQuery,
  usePositionsQuery,
  useTeamsQuery,
} from '@/features/organization/hooks'
import {
  activeDepartmentOptions,
  activePositionOptions,
  resolveDepartmentSelection,
} from '@/features/organization/structure'
import { fieldError } from '@/utils/fieldError'
import { employeeFormSchema, type EmployeeFormValues } from '../schemas'
import { EMPLOYEE_STATUSES, type EmployeeDetail } from '../types'
import classes from './EmployeeForm.module.css'

interface EmployeeFormProps {
  initialValues?: Partial<EmployeeFormValues>
  employee?: EmployeeDetail
  submitLabel: string
  onSubmit: (values: EmployeeFormValues) => Promise<void>
  onCancel: () => void
}

const STATUS_OPTIONS = EMPLOYEE_STATUSES.map((status) => ({
  value: status,
  label: status.charAt(0) + status.slice(1).toLowerCase(),
}))

function toFormValues(employee?: EmployeeDetail, initial?: Partial<EmployeeFormValues>): EmployeeFormValues {
  return {
    employeeNumber: employee?.employeeNumber ?? initial?.employeeNumber ?? '',
    firstName: employee?.firstName ?? initial?.firstName ?? '',
    lastName: employee?.lastName ?? initial?.lastName ?? '',
    workEmail: employee?.workEmail ?? initial?.workEmail ?? '',
    personalEmail: employee?.personalEmail ?? initial?.personalEmail ?? '',
    phone: employee?.phone ?? initial?.phone ?? '',
    status: employee?.status ?? initial?.status ?? 'ACTIVE',
    hireDate: employee?.hireDate ?? initial?.hireDate ?? '',
    dateOfBirth: employee?.dateOfBirth ?? initial?.dateOfBirth ?? '',
    departmentId: employee?.departmentId ?? initial?.departmentId ?? '',
    positionId: employee?.positionId ?? initial?.positionId ?? '',
    teamId: employee?.teamId ?? initial?.teamId ?? '',
    managerId: employee?.managerId ?? initial?.managerId ?? '',
    locationId: employee?.locationId ?? initial?.locationId ?? '',
    jobTitle: employee?.jobTitle ?? initial?.jobTitle ?? '',
  }
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={classes.section}>
      <h3 className={classes.sectionTitle}>{title}</h3>
      <div className={classes.grid}>{children}</div>
    </section>
  )
}

export function EmployeeForm({ initialValues, employee, submitLabel, onSubmit, onCancel }: EmployeeFormProps) {
  const organizationId = useAuth().user?.organizationId ?? null
  const departments = useDepartmentsQuery({ activeOnly: true })
  const teams = useTeamsQuery()
  const locations = useLocationsQuery()

  const form = useForm({
    defaultValues: toFormValues(employee, initialValues),
    validators: {
      onSubmit: employeeFormSchema,
    },
    onSubmit: async ({ value }) => {
      await onSubmit(value)
    },
  })

  const departmentId = useStore(form.store, (state) => state.values.departmentId) ?? ''
  const positionId = useStore(form.store, (state) => state.values.positionId) ?? ''
  const departmentOptions = departments.isSuccess
    ? activeDepartmentOptions(departments.data?.data ?? [], organizationId)
    : null
  const positions = usePositionsQuery({
    activeOnly: true,
    departmentId: departmentId || undefined,
  })
  const positionOptions = positions.isSuccess
    ? activePositionOptions(positions.data?.data ?? [], organizationId, departmentId || null)
    : null

  useEffect(() => {
    const keepDepartment = Boolean(employee?.departmentId) && employee?.departmentId === departmentId
    const nextDepartment = keepDepartment
      ? departmentId
      : resolveDepartmentSelection(departmentId, departmentOptions)
    if (nextDepartment !== departmentId) {
      form.setFieldValue('departmentId', nextDepartment)
    }
    const keepPosition =
      Boolean(employee?.positionId) &&
      employee?.positionId === positionId &&
      (employee?.departmentId ?? '') === departmentId
    const nextPosition = keepPosition
      ? positionId
      : resolveDepartmentSelection(positionId, positionOptions)
    if (nextPosition !== positionId) {
      form.setFieldValue('positionId', nextPosition)
    }
  }, [departmentId, departmentOptions, employee, positionId, positionOptions, form])

  const departmentSelectOptions = [...(departmentOptions ?? [])]
  if (
    employee?.departmentId &&
    employee.departmentId === departmentId &&
    !departmentSelectOptions.some((option) => option.value === employee.departmentId)
  ) {
    departmentSelectOptions.unshift({
      value: employee.departmentId,
      label: employee.departmentName ?? 'Current department',
    })
  }
  const positionSelectOptions = [...(positionOptions ?? [])]
  if (
    employee?.positionId &&
    employee.positionId === positionId &&
    !positionSelectOptions.some((option) => option.value === employee.positionId)
  ) {
    positionSelectOptions.unshift({
      value: employee.positionId,
      label: employee.positionTitle ?? 'Current position',
    })
  }
  const teamOptions = teams.data?.data.map((t) => ({ value: t.id, label: t.name })) ?? []
  const locationOptions =
    locations.data?.data.map((l) => ({ value: l.id, label: l.name })) ?? []

  return (
    <form
      className={classes.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <p className={classes.hint}>
        Hire date is the original start with the company. Employment contracts and home address are managed on the
        employee profile.
      </p>
      <div className={classes.body}>
        <FormSection title="Basic information">
          <form.Field name="firstName">
            {(field) => (
              <TextInput
                label="First name"
                placeholder="Jamie"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="lastName">
            {(field) => (
              <TextInput
                label="Last name"
                placeholder="Smith"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="employeeNumber">
            {(field) => (
              <TextInput
                label="Employee number"
                placeholder="EMP-0004"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="status">
            {(field) => (
              <Select
                label="Status"
                data={STATUS_OPTIONS}
                value={field.state.value}
                onChange={(value) =>
                  field.handleChange((value as EmployeeFormValues['status']) ?? 'ACTIVE')
                }
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="hireDate">
            {(field) => (
              <TextInput
                type="date"
                label="Hire date"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
              />
            )}
          </form.Field>
          <form.Field name="dateOfBirth">
            {(field) => (
              <TextInput
                type="date"
                label="Date of birth"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
              />
            )}
          </form.Field>
        </FormSection>

        <FormSection title="Contact">
          <form.Field name="workEmail">
            {(field) => (
              <TextInput
                className={classes.full}
                label="Work email"
                placeholder="name@company.com"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="personalEmail">
            {(field) => (
              <TextInput
                label="Personal email"
                placeholder="name@email.com"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="phone">
            {(field) => (
              <TextInput
                label="Phone"
                placeholder="+387 61 000 000"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
              />
            )}
          </form.Field>
        </FormSection>

        <FormSection title="Job">
          <form.Field name="jobTitle">
            {(field) => (
              <TextInput
                className={classes.full}
                label="Job title"
                placeholder="e.g. Software Engineer"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.currentTarget.value)}
              />
            )}
          </form.Field>
          <form.Field name="departmentId">
            {(field) => (
              <Select
                label="Department"
                placeholder="Select department"
                clearable
                searchable
                data={departmentSelectOptions}
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? '')}
              />
            )}
          </form.Field>
          <form.Field name="positionId">
            {(field) => (
              <Select
                label="Position"
                placeholder="Select position"
                clearable
                searchable
                data={positionSelectOptions}
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? '')}
              />
            )}
          </form.Field>
          <form.Field name="teamId">
            {(field) => (
              <Select
                label="Team"
                placeholder="Select team"
                clearable
                searchable
                data={teamOptions}
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? '')}
              />
            )}
          </form.Field>
          <form.Field name="locationId">
            {(field) => (
              <Select
                label="Location"
                placeholder="Select location"
                clearable
                searchable
                data={locationOptions}
                value={field.state.value || null}
                onChange={(value) => field.handleChange(value ?? '')}
              />
            )}
          </form.Field>
        </FormSection>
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
