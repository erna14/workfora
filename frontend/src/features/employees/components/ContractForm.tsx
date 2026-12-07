import { Button, Select, TextInput } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { fieldError } from '@/utils/fieldError'
import { contractFormSchema, type ContractFormValues } from '../schemas'
import { CONTRACT_STATUSES, WORK_ARRANGEMENTS, type EmployeeContract } from '../types'
import classes from './EmployeeForm.module.css'

interface ContractFormProps {
  contract?: EmployeeContract
  submitLabel: string
  onSubmit: (values: ContractFormValues) => Promise<void>
  onCancel: () => void
}

const ARRANGEMENT_OPTIONS = WORK_ARRANGEMENTS.map((value) => ({
  value,
  label: value.charAt(0) + value.slice(1).toLowerCase(),
}))

const STATUS_OPTIONS = CONTRACT_STATUSES.map((value) => ({
  value,
  label: value === 'CURRENT' ? 'Current' : 'Ended',
}))

function toValues(contract?: EmployeeContract): ContractFormValues {
  return {
    employmentType: contract?.employmentType ?? '',
    contractType: contract?.contractType ?? '',
    startDate: contract?.startDate ?? '',
    endDate: contract?.endDate ?? '',
    probationEndDate: contract?.probationEndDate ?? '',
    workArrangement: contract?.workArrangement ?? 'ONSITE',
    weeklyHours: contract?.weeklyHours != null ? String(contract.weeklyHours) : '',
    terminationDate: contract?.terminationDate ?? '',
    terminationReason: contract?.terminationReason ?? '',
    status: contract?.status ?? 'CURRENT',
  }
}

export function ContractForm({ contract, submitLabel, onSubmit, onCancel }: ContractFormProps) {
  const form = useForm({
    defaultValues: toValues(contract),
    validators: { onSubmit: contractFormSchema },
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
        Saving a current contract ends the previous current contract. The employee stays active until someone
        deactivates them.
      </p>
      <div className={classes.body}>
        <div className={classes.grid}>
          <form.Field name="employmentType">
            {(field) => (
              <TextInput
                label="Employment type"
                placeholder="Full-time"
                required
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="contractType">
            {(field) => (
              <TextInput
                label="Contract type"
                placeholder="Permanent"
                required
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
                label="Contract start"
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
                label="Contract end"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="probationEndDate">
            {(field) => (
              <TextInput
                type="date"
                label="Probation end"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="weeklyHours">
            {(field) => (
              <TextInput
                label="Weekly hours"
                inputMode="decimal"
                placeholder="40"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="workArrangement">
            {(field) => (
              <Select
                label="Work arrangement"
                data={ARRANGEMENT_OPTIONS}
                value={field.state.value}
                onChange={(value) => field.handleChange((value as ContractFormValues['workArrangement']) ?? 'ONSITE')}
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
                onChange={(value) => field.handleChange((value as ContractFormValues['status']) ?? 'CURRENT')}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="terminationDate">
            {(field) => (
              <TextInput
                type="date"
                label="Termination date"
                value={field.state.value ?? ''}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                error={fieldError(field.state.meta.errors)}
              />
            )}
          </form.Field>
          <form.Field name="terminationReason">
            {(field) => (
              <TextInput
                label="Termination reason"
                value={field.state.value ?? ''}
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
