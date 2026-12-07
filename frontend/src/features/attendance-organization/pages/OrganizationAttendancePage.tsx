import { ActionIcon, Button, Menu, Popover, SegmentedControl, Select, Stack, Text, TextInput } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { DatePickerInput, MonthPicker } from '@mantine/dates'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  Clock3,
  Download,
  ListFilter,
  LogOut,
  MoreHorizontal,
  Search,
  SlidersHorizontal,
  TriangleAlert,
  UserRound,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '@/app/providers/AuthProvider'
import { canSeeNavItem, ORGANIZATION_ATTENDANCE_ROLES } from '@/app/layouts/navConfig'
import { createDataTableHelper, DataTable } from '@/components/list'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { PageHeader } from '@/components/ui/PageHeader'
import { QueryState } from '@/components/ui/QueryState'
import { fetchAdminAttendance } from '@/features/attendance/api'
import { useAttendanceOverviewQuery } from '@/features/attendance/hooks'
import type { AttendanceRecord } from '@/features/attendance/types'
import { useEmployeesQuery } from '@/features/employees/hooks'
import { useDepartmentsQuery } from '@/features/organization/hooks'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { api } from '@/services/apiClient'
import type { PageResponse } from '@/types/api'
import { fetchHolidays } from '@/features/work-records/workRecordsHolidays'
import {
  clock,
  currentWeekRange,
  flagClass,
  flags,
  formatToday,
  hoursLabel,
  isoDate,
  monthBounds,
  peopleLabel,
  statusClass,
  statusText,
  workedLabel,
  workingDays,
} from '../structure'
import classes from './OrganizationAttendancePage.module.css'

const helper = createDataTableHelper<AttendanceRecord>()

type RecordTab = 'all' | 'WORKING' | 'ON_BREAK' | 'COMPLETED' | 'MISSING'

const RECORD_TABS: Array<{ value: RecordTab; label: string }> = [
  { value: 'all', label: 'All records' },
  { value: 'WORKING', label: 'Working' },
  { value: 'ON_BREAK', label: 'On break' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'MISSING', label: 'Missing check-out' },
]

function formatShortRange(range: [string, string]): string {
  const format = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
  const start = new Date(`${range[0]}T00:00:00`)
  const end = new Date(`${range[1]}T00:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return ''
  return `${format.format(start)} – ${format.format(end)}`
}

interface LeaveSpan {
  employeeId: string
  startDate: string
  endDate: string
}

async function fetchAttendanceRange(from: string, to: string): Promise<AttendanceRecord[]> {
  const rows: AttendanceRecord[] = []
  let page = 0
  let totalPages = 1
  while (page < totalPages && page < 8) {
    const result = await fetchAdminAttendance({ page, size: 200, from, to, sort: 'workDate,desc' })
    rows.push(...result.data)
    totalPages = result.meta.totalPages ?? 1
    page += 1
  }
  return rows
}

function matchesTab(record: AttendanceRecord, tab: RecordTab): boolean {
  if (tab === 'all') return true
  if (tab === 'MISSING') return record.missingCheckout
  return record.sessionState === tab
}

function downloadCsv(rows: AttendanceRecord[], departmentByEmployee: Map<string, string>) {
  const header = ['Employee', 'Department', 'Date', 'Check-in', 'Check-out', 'Break', 'Worked', 'Status']
  const lines = rows.map((row) =>
    [
      row.employeeName ?? '',
      departmentByEmployee.get(row.employeeId) ?? '',
      row.workDate,
      clock(row.checkInAt),
      clock(row.checkOutAt),
      hoursLabel(row.totalBreakSeconds),
      workedLabel(row),
      [statusText(row), ...flags(row).map((flag) => flag.label)].join(' '),
    ]
      .map((value) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value))
      .join(','),
  )
  const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'organization-attendance.csv'
  link.click()
  URL.revokeObjectURL(url)
}

export default function OrganizationAttendancePage() {
  const navigate = useNavigate()
  const isNarrow = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false })
  const { hasPermission, hasRole } = useAuth()
  const canView = canSeeNavItem(
    { permissions: ['attendance:read'], roles: [...ORGANIZATION_ATTENDANCE_ROLES] },
    hasPermission,
    hasRole,
  )
  const now = new Date()
  const [cursor, setCursor] = useState({ year: now.getFullYear(), monthIndex: now.getMonth() })
  const [range, setRange] = useState<[string, string]>(() => currentWeekRange(now))
  const [monthOpen, setMonthOpen] = useState(false)
  const [tab, setTab] = useState<RecordTab>('all')
  const [statusOpen, setStatusOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 250)
  const [departmentId, setDepartmentId] = useState('all')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)

  useEffect(() => {
    if (!isNarrow) {
      setStatusOpen(false)
      setFiltersOpen(false)
    }
  }, [isNarrow])

  const month = monthBounds(cursor.year, cursor.monthIndex)
  const previous = monthBounds(
    cursor.monthIndex === 0 ? cursor.year - 1 : cursor.year,
    cursor.monthIndex === 0 ? 11 : cursor.monthIndex - 1,
  )
  const today = isoDate(now)
  const spanFrom = range[0] < month.from ? range[0] : month.from
  const spanTo = range[1] > month.to ? range[1] : month.to

  const overviewQuery = useAttendanceOverviewQuery(undefined, canView)
  const employeesQuery = useEmployeesQuery({ page: 0, size: 100, status: 'ACTIVE', sort: 'lastName,asc' })
  const departmentsQuery = useDepartmentsQuery({ activeOnly: true })
  const recordsQuery = useQuery({
    queryKey: ['attendance', 'org-board', spanFrom, spanTo],
    queryFn: () => fetchAttendanceRange(spanFrom, spanTo),
    enabled: canView,
  })
  const previousQuery = useQuery({
    queryKey: ['attendance', 'org-board', 'previous', previous.from, previous.to],
    queryFn: () => fetchAttendanceRange(previous.from, previous.to),
    enabled: canView,
  })
  const leaveQuery = useQuery({
    queryKey: ['attendance', 'org-board', 'leave'],
    queryFn: async () => {
      const response = await api.get<PageResponse<LeaveSpan>>('/leave/requests?size=200&status=APPROVED')
      return response.data
    },
    enabled: canView,
    retry: false,
  })
  const holidayQuery = useQuery({
    queryKey: ['attendance', 'org-board', 'holidays'],
    queryFn: fetchHolidays,
    enabled: canView,
    retry: false,
  })

  const employees = employeesQuery.data?.data ?? []
  const employeeById = useMemo(() => new Map(employees.map((employee) => [employee.id, employee])), [employees])
  const departmentNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const department of departmentsQuery.data?.data ?? []) map.set(department.id, department.name)
    return map
  }, [departmentsQuery.data])
  const departmentByEmployee = useMemo(() => {
    const map = new Map<string, string>()
    for (const employee of employees) {
      const name = employee.departmentId ? departmentNameById.get(employee.departmentId) : null
      if (name) map.set(employee.id, name)
    }
    return map
  }, [departmentNameById, employees])
  const departments = useMemo(() => {
    const used = new Set(employees.map((employee) => employee.departmentId).filter((id): id is string => Boolean(id)))
    return [...departmentNameById.entries()]
      .filter(([id]) => used.has(id))
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [departmentNameById, employees])

  const holidayDates = useMemo(
    () => new Set((holidayQuery.data ?? []).map((holiday) => holiday.holidayDate).filter(Boolean)),
    [holidayQuery.data],
  )

  const monthRecords = useMemo(
    () => (recordsQuery.data ?? []).filter((record) => record.workDate >= month.from && record.workDate <= month.to),
    [month.from, month.to, recordsQuery.data],
  )

  const filtered = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase()
    return (recordsQuery.data ?? []).filter((record) => {
      if (record.workDate < range[0] || record.workDate > range[1]) return false
      if (!matchesTab(record, tab)) return false
      const employee = employeeById.get(record.employeeId)
      if (departmentId !== 'all' && employee?.departmentId !== departmentId) return false
      if (!needle) return true
      const name = (record.employeeName ?? '').toLowerCase()
      const department = (departmentByEmployee.get(record.employeeId) ?? '').toLowerCase()
      return name.includes(needle) || department.includes(needle) || (employee?.employeeNumber ?? '').toLowerCase().includes(needle)
    })
  }, [debouncedSearch, departmentByEmployee, departmentId, employeeById, range, recordsQuery.data, tab])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize)
  const showingFrom = filtered.length === 0 ? 0 : safePage * pageSize + 1
  const showingTo = Math.min(filtered.length, (safePage + 1) * pageSize)

  const onLeaveToday = useMemo(() => {
    if (!leaveQuery.data || employeesQuery.isLoading) return null
    const active = new Set(employees.map((employee) => employee.id))
    let count = 0
    const seen = new Set<string>()
    for (const leave of leaveQuery.data) {
      if (!active.has(leave.employeeId) || seen.has(leave.employeeId)) continue
      if (leave.startDate <= today && leave.endDate >= today) {
        seen.add(leave.employeeId)
        count += 1
      }
    }
    return count
  }, [employees, employeesQuery.isLoading, leaveQuery.data, today])

  const monthHours = useMemo(
    () => monthRecords.reduce((sum, record) => sum + (record.netWorkSeconds ?? 0), 0),
    [monthRecords],
  )

  const glance = useMemo(() => {
    const through = today >= month.from && today <= month.to ? today : undefined
    const days = workingDays(cursor.year, cursor.monthIndex, holidayDates, through)
    const daySet = new Set(days)
    const attended = monthRecords.filter((record) => record.checkInAt && daySet.has(record.workDate)).length
    const expected = employees.length * days.length
    const rate = expected > 0 ? (attended / expected) * 100 : null
    const prevThrough = previous.to
    const prevDays = workingDays(
      cursor.monthIndex === 0 ? cursor.year - 1 : cursor.year,
      cursor.monthIndex === 0 ? 11 : cursor.monthIndex - 1,
      holidayDates,
      prevThrough,
    )
    const prevDaySet = new Set(prevDays)
    const prevAttended = (previousQuery.data ?? []).filter(
      (record) => record.checkInAt && prevDaySet.has(record.workDate),
    ).length
    const prevExpected = employees.length * prevDays.length
    const prevRate = prevExpected > 0 ? (prevAttended / prevExpected) * 100 : null
    const workedDays = monthRecords.filter((record) => record.checkInAt).length
    return {
      rate,
      delta: rate != null && prevRate != null ? rate - prevRate : null,
      averageSeconds: workedDays > 0 ? monthHours / workedDays : null,
      workingDayCount: workingDays(cursor.year, cursor.monthIndex, holidayDates).length,
      late: monthRecords.filter((record) => record.late).length,
      missing: monthRecords.filter((record) => record.missingCheckout).length,
    }
  }, [
    cursor.monthIndex,
    cursor.year,
    employees.length,
    holidayDates,
    month.from,
    month.to,
    monthHours,
    monthRecords,
    previous.to,
    previousQuery.data,
    today,
  ])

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

  function selectMonth(value: string | null) {
    if (!value) return
    const [yearText, monthText] = value.slice(0, 7).split('-')
    const year = Number(yearText)
    const monthIndex = Number(monthText) - 1
    if (!Number.isFinite(year) || !Number.isFinite(monthIndex)) return
    const bounds = monthBounds(year, monthIndex)
    setCursor({ year, monthIndex })
    setRange([bounds.from, bounds.to])
    setPage(0)
    setMonthOpen(false)
  }

  const filtersActive = search.trim().length > 0 || departmentId !== 'all'

  function filterFields(fullWidth: boolean) {
    return (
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
          w={fullWidth ? '100%' : 200}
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
          w={fullWidth ? '100%' : 170}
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
          w={fullWidth ? '100%' : 176}
        />
      </>
    )
  }

  if (!canView) {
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

  const present = overviewQuery.data?.presentCount
  const lateToday = overviewQuery.data?.lateCount
  const missingToday = overviewQuery.data?.missingCheckoutCount
  const figuresReady = !recordsQuery.isLoading && !employeesQuery.isLoading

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
              disabled={filtered.length === 0}
              onClick={() => downloadCsv(filtered, departmentByEmployee)}
            >
              Export
            </Button>
            <Popover opened={monthOpen} onChange={setMonthOpen} position="bottom-end" withinPortal>
              <Popover.Target>
                <Button
                  color="brand"
                  leftSection={<CalendarDays size={15} />}
                  rightSection={<ChevronDown size={14} />}
                  onClick={() => setMonthOpen((open) => !open)}
                >
                  {month.label}
                </Button>
              </Popover.Target>
              <Popover.Dropdown>
                <MonthPicker
                  value={`${month.from}`}
                  onChange={selectMonth}
                />
              </Popover.Dropdown>
            </Popover>
          </>
        }
      />

      <div className={classes.statGrid}>
        <StatCard
          icon={<Users size={18} />}
          tone={classes.toneGreen}
          label="Present today"
          value={overviewQuery.isLoading ? '—' : String(present ?? 0)}
          hint={peopleLabel(present ?? 0)}
        />
        <StatCard
          icon={<Clock3 size={18} />}
          tone={classes.toneOrange}
          label="Late today"
          value={overviewQuery.isLoading ? '—' : String(lateToday ?? 0)}
          hint={peopleLabel(lateToday ?? 0)}
        />
        <StatCard
          icon={<CalendarDays size={18} />}
          tone={classes.toneViolet}
          label="On leave"
          value={onLeaveToday == null ? '—' : String(onLeaveToday)}
          hint={peopleLabel(onLeaveToday ?? 0)}
        />
        <StatCard
          icon={<LogOut size={18} />}
          tone={classes.toneRed}
          label="Missing check-out"
          value={overviewQuery.isLoading ? '—' : String(missingToday ?? 0)}
          hint={peopleLabel(missingToday ?? 0)}
        />
        <StatCard
          icon={<BarChart3 size={18} />}
          tone={classes.toneBlue}
          label="Total worked hours"
          value={figuresReady ? hoursLabel(monthHours) : '—'}
          hint="this month"
        />
      </div>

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
            <div className={classes.toolbarTools}>{filterFields(false)}</div>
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
          {filterFields(true)}
          <Button onClick={() => setFiltersOpen(false)}>Done</Button>
        </Stack>
      </AppDrawer>

      <section className={classes.glance} aria-label="This month at a glance">
        <h2 className={classes.glanceTitle}>This month at a glance</h2>
        <div className={classes.glanceGrid}>
          <GlanceCard
            icon={<Users size={16} />}
            tone={classes.toneGreen}
            label="Attendance rate"
            value={figuresReady && glance.rate != null ? `${glance.rate.toFixed(1)}%` : '—'}
            extra={
              figuresReady && glance.delta != null ? (
                <span className={glance.delta >= 0 ? classes.deltaUp : classes.deltaDown}>
                  {glance.delta > 0 ? '+' : ''}
                  {glance.delta.toFixed(1)}%
                </span>
              ) : null
            }
          />
          <GlanceCard
            icon={<Clock3 size={16} />}
            tone={classes.toneOrange}
            label={
              <>
                Average worked hours<span className={classes.keep}> / day</span>
              </>
            }
            value={figuresReady && glance.averageSeconds != null ? hoursLabel(glance.averageSeconds) : '—'}
          />
          <GlanceCard
            icon={<CalendarDays size={16} />}
            tone={classes.toneViolet}
            label="Total working days"
            value={String(glance.workingDayCount)}
          />
          <GlanceCard
            icon={<TriangleAlert size={16} />}
            tone={classes.toneOrange}
            label="Late arrivals"
            value={figuresReady ? String(glance.late) : '—'}
          />
          <GlanceCard
            icon={<LogOut size={16} />}
            tone={classes.toneBlue}
            label="Missing check-outs"
            value={figuresReady ? String(glance.missing) : '—'}
          />
        </div>
      </section>
    </div>
  )
}

function StatCard({
  icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: ReactNode
  tone: string
  label: string
  value: string
  hint: string
}) {
  return (
    <article className={classes.statCard}>
      <span className={`${classes.statIcon} ${tone}`} aria-hidden>
        {icon}
      </span>
      <div>
        <p className={classes.statLabel}>{label}</p>
        <p className={classes.statValue}>{value}</p>
        <p className={classes.statHint}>{hint}</p>
      </div>
    </article>
  )
}

function GlanceCard({
  icon,
  tone,
  label,
  value,
  extra,
}: {
  icon: ReactNode
  tone: string
  label: ReactNode
  value: string
  extra?: ReactNode
}) {
  return (
    <article className={classes.glanceCard}>
      <span className={`${classes.glanceIcon} ${tone}`} aria-hidden>
        {icon}
      </span>
      <div>
        <p className={classes.glanceLabel}>{label}</p>
        <p className={classes.glanceValue}>
          {value}
          {extra}
        </p>
      </div>
    </article>
  )
}
