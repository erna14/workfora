import { Button, Group, Modal, Stack, Text } from '@mantine/core'
import { formatDate } from '@/utils/format'
import type { PayrollPeriod } from '../types'

interface ProcessPayrollDialogProps {
  period: PayrollPeriod | null
  openAssignments: number | null
  pending: boolean
  onClose: () => void
  onConfirm: () => void
}

export function ProcessPayrollDialog({
  period,
  openAssignments,
  pending,
  onClose,
  onConfirm,
}: ProcessPayrollDialogProps) {
  return (
    <Modal opened={period != null} onClose={onClose} title="Process payroll" centered>
      {period ? (
        <Stack gap="sm">
          <Text fw={650}>{period.name}</Text>
          <Text size="sm" c="dimmed">
            {formatDate(period.startDate)} – {formatDate(period.endDate)}
          </Text>
          <Text size="sm">
            {openAssignments == null
              ? 'Open salary assignments are still loading. Wait until the count is known before processing.'
              : `Payroll will be calculated for ${openAssignments === 1 ? '1 employee' : `${openAssignments} employees`} with a single open salary assignment. Each payslip uses that basic salary plus the structure’s earnings and deductions.`}
          </Text>
          <Text size="sm">
            The period is paid in full. Attendance, overtime, tax rules, and date proration are not applied.
          </Text>
          <Text size="sm">
            Processing closes the period. A closed period cannot be processed again, and there is no reopen action.
          </Text>
          {openAssignments === 0 ? (
            <Text size="sm">
              No open salary assignments were found. Processing will close the period and generate no payslips.
            </Text>
          ) : null}
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button loading={pending} onClick={onConfirm} disabled={openAssignments == null}>
              Process and close
            </Button>
          </Group>
        </Stack>
      ) : null}
    </Modal>
  )
}
