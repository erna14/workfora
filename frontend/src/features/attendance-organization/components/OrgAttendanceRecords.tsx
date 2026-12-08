import { ActionIcon, Button, Menu, SegmentedControl, Select, Stack, TextInput } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { CalendarDays, ListFilter, MoreHorizontal, Search, SlidersHorizontal, UserRound } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { createDataTableHelper, DataTable } from '@/components/list'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import type { AttendanceRecord } from '@/features/attendance/types'
import {
  clock,
  flagClass,
  flags,
  formatShortRange,
  formatToday,
  hoursLabel,
  statusClass,
  statusText,
  workedLabel,
} from '../structure'
import { RECORD_TABS, type RecordTab } from '../types'
import type { OrganizationAttendanceBoard } from '../hooks'
import classes from '../pages/OrganizationAttendancePage.module.css'

const helper = createDataTableHelper<AttendanceRecord>()

interface OrgAttendanceRecordsProps {
  board: OrganizationAttendanceBoard
}

export function OrgAttendanceRecords({ board }: OrgAttendanceRecordsProps) {
  const navigate = useNavigate()
  const {
    isNarrow,
    tab,
    setTab,
    range,
    setRange,
    search,
    setSearch,
    departmentId,
    setDepartmentId,
    departments,
    departmentByEmployee,
    statusOpen,
    setStatusOpen,
    filtersOpen,
    setFiltersOpen,
    filtersActive,
    recordsQuery,
    filtered,
    pageRows,
    pageCount,
    safePage,
    pageSize,
    setPage,
    setPageSize,
    showingFrom,
    showingTo,
  } = board

  const columns = useMemo(
    () =>
      helper.columns([
        helper.display({
          id: 'employee',
          header: 'Employee',
          cell: ({ row }) => {
            const department = departmentByEmployee.get(row.original.employeeId)
            return (
              <div className={classes.person}>
                <UserAvatar id={row.original.employeeId} name={row.original.employeeName} size={32} />
                <div className={classes.personText}>
                  <span className={classes.personName}>{row.original.employeeName || 'Unknown'}</span>
                  {department ? <span className={classes.personMeta}>{department}</span> : null}
                </div>
              </div>
            )
          },
        }),
        helper.display({
          id: 'date',
          header: 'Date',
          cell: ({ row }) => <span className={classes.dateCell}>{formatToday(row.original.workDate)}</span>,
        }),
        helper.display({
          id: 'checkIn',
          header: 'Check-in',
          cell: ({ row }) => <span className={classes.time}>{clock(row.original.checkInAt)}</span>,
        }),
        helper.display({
          id: 'checkOut',
          header: 'Check-out',
          cell: ({ row }) => <span className={classes.time}>{clock(row.original.checkOutAt)}</span>,
        }),
        helper.display({
          id: 'break',
          header: 'Break',
          cell: ({ row }) => <span className={classes.time}>{hoursLabel(row.original.totalBreakSeconds)}</span>,
        }),
        helper.display({
          id: 'worked',
          header: 'Worked',
          cell: ({ row }) => <span className={classes.net}>{workedLabel(row.original)}</span>,
        }),
        helper.display({
          id: 'status',
          header: 'Status',
          cell: ({ row }) => (
            <div className={classes.dayStatus}>
              <span className={`${classes.pill} ${statusClass(row.original)}`}>{statusText(row.original)}</span>
              {flags(row.original).map((note) => (
                <span key={note.label} className={`${classes.note} ${flagClass(note.tone)}`}>
                  {note.label}
                </span>
              ))}
            </div>
          ),
        }),
        helper.display({
          id: 'actions',
          header: '',
          cell: ({ row }) => (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={`Actions for ${row.original.employeeName || 'employee'}`}
                  onClick={(event) => event.stopPropagation()}
                >
                  <MoreHorizontal size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  leftSection={<UserRound size={14} />}
                  onClick={() => navigate(`/employees/${row.original.employeeId}`)}
                >
                  View employee
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          ),
        }),
      ]),
    [departmentByEmployee, navigate],
  )

  const filterFields = (
    <>
      <TextInput
        size="sm"
        placeholder="Search employee..."
        aria-label="Search employee"
        leftSection={<Search size={14} />}
        value={search}
        onChange={(event) => {
          setSearch(event.currentTarget.value)
          setPage(0)
        }}
        w="100%"
      />
      <Select
        size="sm"
        aria-label="Department"
        value={departmentId}
        data={[{ value: 'all', label: 'All departments' }, ...departments]}
        onChange={(value) => {
          setDepartmentId(value ?? 'all')
          setPage(0)
        }}
        w="100%"
        allowDeselect={false}
      />
      <DatePickerInput
        type="range"
        size="sm"
        aria-label="Date range"
        value={range}
        valueFormat="MMM D"
        leftSection={<CalendarDays size={14} />}
        allowSingleDateInRange
        onChange={(value) => {
          const [start, end] = value
          if (!start || !end) return
          setRange([start, end])
          setPage(0)
        }}
        w="100%"
      />
    </>
  )

  return (
    <>
      <section className={classes.history} aria-label="Organization records">
        {isNarrow ? (
          <div className={classes.mobileBar}>
            <div className={classes.mobileSummary}>
              <span className={classes.mobileTitle}>{RECORD_TABS.find((item) => item.value === tab)?.label}</span>
              <span className={classes.mobileMeta}>{formatShortRange(range)}</span>
            </div>
            <div className={classes.mobileActions}>
              <ActionIcon
                variant={tab === 'all' ? 'default' : 'light'}
                color={tab === 'all' ? undefined : 'blue'}
                size="lg"
                aria-label="Record status"
                aria-expanded={statusOpen}
                onClick={() => setStatusOpen(true)}
              >
                <ListFilter size={16} />
              </ActionIcon>
              <ActionIcon
                variant={filtersActive ? 'light' : 'default'}
                color={filtersActive ? 'blue' : undefined}
                size="lg"
                aria-label={filtersActive ? 'Filters, in use' : 'Filters'}
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen(true)}
              >
                <SlidersHorizontal size={16} />
              </ActionIcon>
            </div>
          </div>
        ) : (
          <div className={classes.toolbar}>
            <div className={classes.tabScroll}>
              <SegmentedControl
                size="sm"
                value={tab}
                onChange={(value) => {
                  setTab(value as RecordTab)
                  setPage(0)
                }}
                data={RECORD_TABS.map((item) => ({
                  label: item.value === 'all' ? 'All Records' : item.value === 'MISSING' ? 'Missing Out' : item.label,
                  value: item.value,
                }))}
              />
            </div>
            <div className={classes.toolbarTools}>
              <TextInput
                size="sm"
                placeholder="Search employee..."
                aria-label="Search employee"
                leftSection={<Search size={14} />}
                value={search}
                onChange={(event) => {
                  setSearch(event.currentTarget.value)
                  setPage(0)
                }}
                w={200}
              />
              <Select
                size="sm"
                aria-label="Department"
                value={departmentId}
                data={[{ value: 'all', label: 'All departments' }, ...departments]}
                onChange={(value) => {
                  setDepartmentId(value ?? 'all')
                  setPage(0)
                }}
                w={170}
                allowDeselect={false}
              />
              <DatePickerInput
                type="range"
                size="sm"
                aria-label="Date range"
                value={range}
                valueFormat="MMM D"
                leftSection={<CalendarDays size={14} />}
                allowSingleDateInRange
                onChange={(value) => {
                  const [start, end] = value
                  if (!start || !end) return
                  setRange([start, end])
                  setPage(0)
                }}
                w={176}
              />
            </div>
          </div>
        )}

        <div className={classes.tableWrap}>
          <QueryState
            isLoading={recordsQuery.isLoading}
            isError={recordsQuery.isError}
            error={recordsQuery.error}
            onRetry={() => void recordsQuery.refetch()}
            isEmpty={!recordsQuery.isLoading && !recordsQuery.isError && filtered.length === 0}
            emptyTitle="No sessions in this range"
            emptyDescription="Adjust the dates, department, or status."
          >
            <DataTable
              data={pageRows}
              columns={columns}
              page={safePage}
              pageSize={pageSize}
              totalPages={pageCount}
              totalElements={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(0)
              }}
              getRowId={(row) => row.id}
              maxHeight={isNarrow ? undefined : 'min(32rem, calc(100vh - 28rem))'}
              summary={`Showing ${showingFrom.toLocaleString()}–${showingTo.toLocaleString()} of ${filtered.length.toLocaleString()} records`}
              emptyTitle="No sessions in this range"
              emptyDescription="Adjust the dates, department, or status."
            />
          </QueryState>
        </div>
      </section>

      <AppDrawer opened={Boolean(isNarrow) && statusOpen} onClose={() => setStatusOpen(false)} title="Record status">
        <Stack gap="xs">
          {RECORD_TABS.map((item) => (
            <Button
              key={item.value}
              variant={tab === item.value ? 'light' : 'subtle'}
              color={tab === item.value ? 'blue' : 'gray'}
              justify="flex-start"
              fullWidth
              onClick={() => {
                setTab(item.value)
                setPage(0)
                setStatusOpen(false)
              }}
            >
              {item.label}
            </Button>
          ))}
        </Stack>
      </AppDrawer>

      <AppDrawer opened={Boolean(isNarrow) && filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">
        <Stack gap="md">
          {filterFields}
          <Button onClick={() => setFiltersOpen(false)}>Done</Button>
        </Stack>
      </AppDrawer>
    </>
  )
}
