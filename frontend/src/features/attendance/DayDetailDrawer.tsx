import { Badge, Group, Stack, Text, Timeline } from '@mantine/core'
import { AppDrawer } from '../../components/ui/AppDrawer'
import type { EmployeeListItem } from '@/features/employees/types'
import type { AttendanceRecord } from './types'
import {
  attendanceFlags,
  cellLabel,
  clock,
  durationOrZero,
  statusName,
  type CellKind,
} from './workRecordsClassification'

interface LeaveSpan {
  employeeId: string
  startDate: string
  endDate: string
  status: string
}

interface DayDetailDrawerProps {
  opened: boolean
  employee: EmployeeListItem | null
  day: string | null
  kind: CellKind | null
  record?: AttendanceRecord
  holidayName?: string
  holidayDescription?: string | null
  leaveSpans: LeaveSpan[]
  canManageHolidays: boolean
  onClose: () => void
  onEditHoliday?: () => void
}

export function DayDetailDrawer({
  opened,
  employee,
  day,
  kind,
  record,
  holidayName,
  holidayDescription,
  leaveSpans,
  canManageHolidays,
  onClose,
  onEditHoliday,
}: DayDetailDrawerProps) {
  const flags = attendanceFlags(record)
  const sessions = record ? [record] : []

  return (
    <AppDrawer
      opened={opened}
      onClose={onClose}
      title={employee && day ? `${employee.firstName} ${employee.lastName} · ${day}` : 'Day details'}
      size={480}
    >
      {employee && day && kind ? (
        <Stack gap="md">
          <Group gap="xs">
            <Badge variant="filled">{cellLabel(kind) || '—'}</Badge>
            <Text size="sm" fw={600}>
              {statusName(kind) || 'No status'}
            </Text>
          </Group>

          {kind === 'holiday' ? (
            <Stack gap={4}>
              <Text size="sm" fw={600}>
                {holidayName || 'Holiday'}
              </Text>
              {holidayDescription ? (
                <Text size="sm" c="dimmed">
                  {holidayDescription}
                </Text>
              ) : null}
              {canManageHolidays && onEditHoliday ? (
                <Text
                  size="sm"
                  c="blue"
                  style={{ cursor: 'pointer', width: 'fit-content' }}
                  onClick={onEditHoliday}
                >
                  Edit holiday
                </Text>
              ) : null}
            </Stack>
          ) : null}

          {(kind === 'leave' || kind === 'leave-present') && leaveSpans.length > 0 ? (
            <Stack gap={4}>
              <Text size="sm" fw={600}>
                Approved leave
              </Text>
              {leaveSpans.map((leave, index) => (
                <Text key={`${leave.startDate}-${index}`} size="sm" c="dimmed">
                  {leave.startDate} → {leave.endDate}
                </Text>
              ))}
            </Stack>
          ) : null}

          {sessions.length === 0 ? (
            <Text size="sm" c="dimmed">
              No attendance session was recorded for this day.
            </Text>
          ) : (
            sessions.map((session) => (
              <Stack key={session.id} gap="sm">
                <Stack gap={2}>
                  <Text size="sm">
                    Check-in: <strong>{clock(session.checkInAt) || '—'}</strong>
                  </Text>
                  <Text size="sm">
                    Check-out: <strong>{clock(session.checkOutAt) || '—'}</strong>
                  </Text>
                  <Text size="sm">
                    Gross: <strong>{durationOrZero(session.grossWorkSeconds)}</strong>
                  </Text>
                  <Text size="sm">
                    Break: <strong>{durationOrZero(session.totalBreakSeconds)}</strong>
                  </Text>
                  <Text size="sm">
                    Net: <strong>{durationOrZero(session.netWorkSeconds)}</strong>
                  </Text>
                </Stack>

                {session.breaks.length > 0 ? (
                  <Stack gap="xs">
                    <Text size="sm" fw={600}>
                      Breaks
                    </Text>
                    <Timeline active={session.breaks.length - 1} bulletSize={18} lineWidth={2}>
                      {session.breaks.map((item) => (
                        <Timeline.Item
                          key={item.id}
                          title={`${clock(item.startedAt) || '—'} → ${clock(item.endedAt) || 'ongoing'}`}
                        >
                          <Text size="xs" c="dimmed">
                            {durationOrZero(item.durationSeconds)}
                          </Text>
                        </Timeline.Item>
                      ))}
                    </Timeline>
                  </Stack>
                ) : null}
              </Stack>
            ))
          )}

          {flags.length > 0 ? (
            <Group gap={6}>
              {flags.map((flag) => (
                <Badge key={flag} variant="outline">
                  {flag}
                </Badge>
              ))}
            </Group>
          ) : null}
        </Stack>
      ) : null}
    </AppDrawer>
  )
}
