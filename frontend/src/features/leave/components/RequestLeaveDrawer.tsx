import { Button, Select, Textarea, TextInput } from '@mantine/core'
import { useForm, useStore } from '@tanstack/react-form'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { fieldError } from '@/utils/fieldError'
import { inclusiveDays } from '../dates'
import { leaveRequestSchema, type LeaveRequestFormValues } from '../schemas'
import type { LeaveType } from '../types'
import classes from '../pages/LeavePage.module.css'

interface RequestLeaveDrawerProps {
  opened: boolean
  types: LeaveType[]
  pending: boolean
  onClose: () => void
  onSubmit: (values: LeaveRequestFormValues) => Promise<void>
}

export function RequestLeaveDrawer({ opened, types, pending, onClose, onSubmit }: RequestLeaveDrawerProps) {
  const form = useForm({
    defaultValues: {
      leaveTypeId: '',
      startDate: '',
      endDate: '',
      reason: '',
    } satisfies LeaveRequestFormValues,
    validators: { onSubmit: leaveRequestSchema },
    onSubmit: async ({ value }) => {
      await onSubmit(value)
      form.reset()
    },
  })

  const days = useStore(form.store, (state) => inclusiveDays(state.values.startDate, state.values.endDate))

  return (
    <AppDrawer opened={opened} onClose={onClose} title="Request leave">
      <form
        className={classes.form}
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <p className={classes.hint}>
          The request is filed for you. Counted days include weekends and public holidays, and the start and end must fall in the same calendar year.
        </p>
        <form.Field name="leaveTypeId">
          {(field) => (
            <Select
              label="Leave type"
              placeholder="Choose a type"
              data={types.map((type) => ({
                value: type.id,
                label: type.maxDaysPerYear == null ? type.name : `${type.name} · ${type.maxDaysPerYear} days / year`,
              }))}
              value={field.state.value || null}
              onChange={(value) => field.handleChange(value ?? '')}
              error={fieldError(field.state.meta.errors)}
              searchable
              required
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
              required
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <p className={classes.hint}>{days == null ? 'Choose both dates to see the day count.' : `${days} calendar day${days === 1 ? '' : 's'}`}</p>
        <form.Field name="reason">
          {(field) => (
            <Textarea
              label="Reason"
              minRows={3}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              error={fieldError(field.state.meta.errors)}
            />
          )}
        </form.Field>
        <Button type="submit" loading={pending}>
          Submit request
        </Button>
      </form>
    </AppDrawer>
  )
}
