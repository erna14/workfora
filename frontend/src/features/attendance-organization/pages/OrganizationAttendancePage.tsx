import { Button, Popover, Text } from '@mantine/core'
import { MonthPicker } from '@mantine/dates'
import { CalendarDays, ChevronDown, Download } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { OrgAttendanceGlance } from '../components/OrgAttendanceGlance'
import { OrgAttendanceRecords } from '../components/OrgAttendanceRecords'
import { OrgAttendanceStatGrid } from '../components/OrgAttendanceStatGrid'
import { useOrganizationAttendanceBoard } from '../hooks'
import { downloadCsv } from '../structure'
import classes from './OrganizationAttendancePage.module.css'

export default function OrganizationAttendancePage() {
  const board = useOrganizationAttendanceBoard()

  if (!board.canView) {
    return (
      <>
        <PageHeader
          title="Organization attendance"
          description="Attendance for people in your organization."
        />
        <Text size="sm" c="dimmed">
          You do not have permission to view organization attendance.
        </Text>
      </>
    )
  }

  return (
    <div className={classes.page}>
      <PageHeader
        title="Organization attendance"
        description="Monitor check-ins, breaks, and working time across the organization."
        actions={
          <>
            <Button
              variant="default"
              leftSection={<Download size={15} />}
              disabled={board.filtered.length === 0}
              onClick={() => downloadCsv(board.filtered, board.departmentByEmployee)}
            >
              Export
            </Button>
            <Popover opened={board.monthOpen} onChange={board.setMonthOpen} position="bottom-end" withinPortal>
              <Popover.Target>
                <Button
                  color="brand"
                  leftSection={<CalendarDays size={15} />}
                  rightSection={<ChevronDown size={14} />}
                  onClick={() => board.setMonthOpen((open) => !open)}
                >
                  {board.month.label}
                </Button>
              </Popover.Target>
              <Popover.Dropdown>
                <MonthPicker value={`${board.month.from}`} onChange={board.selectMonth} />
              </Popover.Dropdown>
            </Popover>
          </>
        }
      />

      <OrgAttendanceStatGrid board={board} />
      <OrgAttendanceRecords board={board} />
      <OrgAttendanceGlance board={board} />
    </div>
  )
}
