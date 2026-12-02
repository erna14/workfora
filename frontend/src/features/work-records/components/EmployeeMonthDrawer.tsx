import { Badge, Group, Stack, Table, Text } from '@mantine/core'
import { AppDrawer } from '@/components/ui/AppDrawer'
import type { EmployeeListItem } from '@/features/employees/types'
import type { AttendanceRecord } from '@/features/attendance/types'
import classes from '../pages/WorkRecordsPage.module.css'
import {
  attendanceFlags,
  cellLabel,
  classifyDay,
  clock,
  durationOrZero,
  statusName,
  type CellKind,
} from '../workRecordsClassification'

interface DayRow {
  day: string
  kind: CellKind
  record?: AttendanceRecord
  holidayName?: string
}

interface EmployeeMonthDrawerProps {
  opened: boolean
  employee: EmployeeListItem | null
  monthLabel: string
  rows: DayRow[]
  onClose: () => void
  onOpenDay: (day: string) => void
}

function summaryFor(rows: DayRow[]) {
  let workingDays = 0
  let present = 0
  let absences = 0
  let leave = 0
  let half = 0
  let incomplete = 0
  let netSeconds = 0
  let breakSeconds = 0
  for (const row of rows) {
    if (row.kind === 'weekend' || row.kind === 'empty' || row.kind === 'holiday') continue
    workingDays += 1
    if (row.kind === 'present' || row.kind === 'live') present += 1
    if (row.kind === 'absent') absences += 1
    if (row.kind === 'leave' || row.kind === 'leave-present') leave += 1
    if (row.kind === 'half') half += 1
    if (row.kind === 'incomplete') incomplete += 1
    netSeconds += row.record?.netWorkSeconds ?? 0
    breakSeconds += row.record?.totalBreakSeconds ?? 0
  }
  return { workingDays, present, absences, leave, half, incomplete, netSeconds, breakSeconds }
}

export function EmployeeMonthDrawer({
  opened,
  employee,
  monthLabel,
  rows,
  onClose,
  onOpenDay,
}: EmployeeMonthDrawerProps) {
  const summary = summaryFor(rows)
  const history = rows.filter((row) => row.kind !== 'weekend' && row.kind !== 'empty')

  return (
    <AppDrawer
      opened={opened}
      onClose={onClose}
      title={employee ? `${employee.firstName} ${employee.lastName}` : 'Employee'}
      size={560}
    >
      {employee ? (
        <Stack gap="md">
          <Stack gap={4}>
            <Text size="sm" c="dimmed">
              {employee.employeeNumber}
              {employee.departmentName ? ` · ${employee.departmentName}` : ''}
              {employee.positionTitle ? ` · ${employee.positionTitle}` : ''}
              {employee.teamName ? ` · ${employee.teamName}` : ''}
            </Text>
            <Text size="sm" c="dimmed">
              Attendance for {monthLabel}
            </Text>
          </Stack>

          <div className={classes.statGrid}>
            <article className={classes.statCard}>
              <div>
                <p className={classes.statLabel}>Working days</p>
                <p className={classes.statValue}>{summary.workingDays}</p>
              </div>
            </article>
            <article className={classes.statCard}>
              <div>
                <p className={classes.statLabel}>Present</p>
                <p className={classes.statValue}>{summary.present}</p>
              </div>
            </article>
            <article className={classes.statCard}>
              <div>
                <p className={classes.statLabel}>Absences</p>
                <p className={classes.statValue}>{summary.absences}</p>
              </div>
            </article>
            <article className={classes.statCard}>
              <div>
                <p className={classes.statLabel}>Leave days</p>
                <p className={classes.statValue}>{summary.leave}</p>
              </div>
            </article>
            <article className={classes.statCard}>
              <div>
                <p className={classes.statLabel}>Half days</p>
                <p className={classes.statValue}>{summary.half}</p>
              </div>
            </article>
            <article className={classes.statCard}>
              <div>
                <p className={classes.statLabel}>No checkout</p>
                <p className={classes.statValue}>{summary.incomplete}</p>
              </div>
            </article>
            <article className={classes.statCard}>
              <div>
                <p className={classes.statLabel}>Worked</p>
                <p className={classes.statValue}>{durationOrZero(summary.netSeconds)}</p>
              </div>
            </article>
            <article className={classes.statCard}>
              <div>
                <p className={classes.statLabel}>Break</p>
                <p className={classes.statValue}>{durationOrZero(summary.breakSeconds)}</p>
              </div>
            </article>
          </div>

          {history.length === 0 ? (
            <Text size="sm" c="dimmed">
              No attendance days in this month yet.
            </Text>
          ) : (
            <Table.ScrollContainer minWidth={480}>
              <Table striped highlightOnHover withTableBorder>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Date</Table.Th>
                    <Table.Th>In</Table.Th>
                    <Table.Th>Out</Table.Th>
                    <Table.Th>Gross</Table.Th>
                    <Table.Th>Break</Table.Th>
                    <Table.Th>Net</Table.Th>
                    <Table.Th>Status</Table.Th>
                    <Table.Th>Flags</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {history.map((row) => {
                    const flags = attendanceFlags(row.record)
                    return (
                      <Table.Tr
                        key={row.day}
                        style={{ cursor: 'pointer' }}
                        onClick={() => onOpenDay(row.day)}
                      >
                        <Table.Td>{row.day}</Table.Td>
                        <Table.Td>{clock(row.record?.checkInAt) || '—'}</Table.Td>
                        <Table.Td>{clock(row.record?.checkOutAt) || '—'}</Table.Td>
                        <Table.Td>{durationOrZero(row.record?.grossWorkSeconds)}</Table.Td>
                        <Table.Td>{durationOrZero(row.record?.totalBreakSeconds)}</Table.Td>
                        <Table.Td>{durationOrZero(row.record?.netWorkSeconds)}</Table.Td>
                        <Table.Td>
                          <Badge variant="light" size="sm">
                            {cellLabel(row.kind) || statusName(row.kind)} · {statusName(row.kind)}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          {flags.length > 0 ? (
                            <Group gap={4}>
                              {flags.map((flag) => (
                                <Badge key={flag} size="xs" variant="outline">
                                  {flag}
                                </Badge>
                              ))}
                            </Group>
                          ) : (
                            '—'
                          )}
                        </Table.Td>
                      </Table.Tr>
                    )
                  })}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Stack>
      ) : null}
    </AppDrawer>
  )
}

export function buildEmployeeMonthRows(
  days: string[],
  today: string,
  employeeId: string,
  recordByKey: Map<string, AttendanceRecord>,
  holidayByDate: Map<string, string>,
  onLeave: (employeeId: string, day: string) => boolean,
): DayRow[] {
  return days.map((day) => {
    const record = recordByKey.get(`${employeeId}|${day}`)
    const holidayName = holidayByDate.get(day)
    const kind = classifyDay(day, today, onLeave(employeeId, day), Boolean(holidayName), record)
    return { day, kind, record, holidayName }
  })
}
