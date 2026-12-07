import { Button, Group, Modal, Stack, Text } from '@mantine/core'
import { useEffect, useState } from 'react'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { formatDateTime } from '@/utils/format'
import { formatDays, formatIsoDate } from '../dates'
import type { LeaveRequest } from '../types'
import classes from '../pages/LeavePage.module.css'

interface LeaveRequestDrawerProps {
  request: LeaveRequest | null
  canApprove: boolean
  canWithdraw: boolean
  withdrawing: boolean
  onClose: () => void
  onApprove: () => void
  onReject: () => void
  onWithdraw: () => Promise<void>
}

export function LeaveRequestDrawer({
  request,
  canApprove,
  canWithdraw,
  withdrawing,
  onClose,
  onApprove,
  onReject,
  onWithdraw,
}: LeaveRequestDrawerProps) {
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const pending = request?.status === 'PENDING'

  useEffect(() => {
    if (!request) setConfirmWithdraw(false)
  }, [request])

  return (
    <>
      <AppDrawer opened={request != null} onClose={onClose} title="Leave request">
        {request ? (
          <Stack gap="md">
            <Group justify="space-between">
              <Text fw={650}>{request.employeeName ?? 'Employee'}</Text>
              <StatusBadge status={request.status} />
            </Group>
            <dl className={classes.detailGrid}>
              <dt>Type</dt>
              <dd>{request.leaveTypeName ?? '—'}</dd>
              <dt>Department</dt>
              <dd>{request.departmentName ?? '—'}</dd>
              <dt>Dates</dt>
              <dd>
                {formatIsoDate(request.startDate)} – {formatIsoDate(request.endDate)}
              </dd>
              <dt>Days</dt>
              <dd>{formatDays(request.days)} calendar days</dd>
              <dt>Reason</dt>
              <dd>{request.reason || '—'}</dd>
              <dt>Review note</dt>
              <dd>{request.reviewNotes || '—'}</dd>
              <dt>Reviewed</dt>
              <dd>{formatDateTime(request.reviewedAt)}</dd>
            </dl>
            {pending && (canApprove || canWithdraw) ? (
              <Group>
                {canApprove ? (
                  <>
                    <Button onClick={onApprove}>Approve</Button>
                    <Button color="red" variant="light" onClick={onReject}>
                      Reject
                    </Button>
                  </>
                ) : null}
                {canWithdraw ? (
                  <Button variant="default" onClick={() => setConfirmWithdraw(true)}>
                    Withdraw
                  </Button>
                ) : null}
              </Group>
            ) : null}
          </Stack>
        ) : null}
      </AppDrawer>
      <Modal opened={confirmWithdraw} onClose={() => setConfirmWithdraw(false)} title="Withdraw request" centered>
        <Stack gap="sm">
          <Text size="sm">
            Withdrawing releases the pending days and closes this request. It is not deleted.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirmWithdraw(false)}>
              Keep request
            </Button>
            <Button
              color="red"
              loading={withdrawing}
              onClick={() => {
                void onWithdraw().then(() => setConfirmWithdraw(false))
              }}
            >
              Withdraw request
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  )
}
