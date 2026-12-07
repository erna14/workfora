import { Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core'
import { useForm } from '@tanstack/react-form'
import { fieldError } from '@/utils/fieldError'
import { formatDays, formatIsoDate } from '../dates'
import { leaveReviewSchema, type LeaveReviewFormValues } from '../schemas'
import type { LeaveRequest } from '../types'

interface ReviewLeaveDialogProps {
  request: LeaveRequest | null
  decision: 'approve' | 'reject' | null
  pending: boolean
  onClose: () => void
  onConfirm: (reviewNotes: string) => Promise<void>
}

export function ReviewLeaveDialog({ request, decision, pending, onClose, onConfirm }: ReviewLeaveDialogProps) {
  const form = useForm({
    defaultValues: { reviewNotes: '' } satisfies LeaveReviewFormValues,
    validators: { onSubmit: leaveReviewSchema },
    onSubmit: async ({ value }) => {
      await onConfirm(value.reviewNotes.trim())
      form.reset()
    },
  })

  const approving = decision === 'approve'

  return (
    <Modal
      opened={request != null && decision != null}
      onClose={onClose}
      title={approving ? 'Approve leave' : 'Reject leave'}
      centered
    >
      {request ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void form.handleSubmit()
          }}
        >
          <Stack gap="sm">
            <Text fw={650}>{request.employeeName ?? 'Employee'}</Text>
            <Text size="sm" c="dimmed">
              {request.leaveTypeName ?? 'Leave'} · {formatIsoDate(request.startDate)} – {formatIsoDate(request.endDate)} · {formatDays(request.days)} days
            </Text>
            <Text size="sm">
              {approving
                ? 'Approving moves these days from pending to used. This request cannot be reviewed again.'
                : 'Rejecting releases the pending days. This request cannot be reviewed again.'}
            </Text>
            <form.Field name="reviewNotes">
              {(field) => (
                <Textarea
                  label="Review note"
                  placeholder="Optional note for the employee"
                  minRows={3}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.currentTarget.value)}
                  error={fieldError(field.state.meta.errors)}
                />
              )}
            </form.Field>
            <Group justify="flex-end">
              <Button variant="default" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" color={approving ? undefined : 'red'} loading={pending}>
                {approving ? 'Approve request' : 'Reject request'}
              </Button>
            </Group>
          </Stack>
        </form>
      ) : null}
    </Modal>
  )
}
