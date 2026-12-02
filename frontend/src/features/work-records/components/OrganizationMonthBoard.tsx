import { ActionIcon, Button, Menu } from '@mantine/core'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3, Download, Pause, Plus, Users } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { QueryState } from '@/components/ui/QueryState'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { api } from '@/services/apiClient'
import type { PageResponse } from '@/types/api'
import { fetchAdminAttendance } from '@/features/attendance/api'
import type { AttendanceRecord } from '@/features/attendance/types'
import type { EmployeeListItem } from '@/features/employees/types'
import { useDepartmentsQuery, useTeamsQuery } from '@/features/organization/hooks'
import { DayDetailDrawer } from './DayDetailDrawer'
import { buildEmployeeMonthRows, EmployeeMonthDrawer } from './EmployeeMonthDrawer'
import { HolidayManageDrawer } from './HolidayManageDrawer'
import { WorkRecordsFilters, type WorkRecordsFilterState } from './WorkRecordsFilters'
import classes from '../pages/WorkRecordsPage.module.css'
import {
  cellLabel,
  classifyDay,
  clock,
  durationLabel,
  durationOrZero,
  isWeekend,
  isoDate,
  monthLabel,
  shiftMonth,
  statusName,
  todayIso,
  weekdayShort,
  type AttendanceFilterStatus,
  type CellKind,
} from '../workRecordsClassification'
import { downloadWorkRecords, type WorkRecordsFileKind } from '../workRecordsExport'
import { fetchHolidays, type HolidayItem } from '../workRecordsHolidays'

const ORG_WIDE_ROLES = ['SUPER_ADMIN', 'HR_ADMIN', 'HR_OFFICER', 'ORG_ADMIN'] as const
const HOLIDAY_ADMIN_ROLES = ['SUPER_ADMIN', 'HR_ADMIN', 'ORG_ADMIN'] as const
const PAGE_SIZE = 8
const AVATAR_TONES = ['blue', 'teal', 'violet', 'orange', 'cyan', 'grape'] as const

interface LeaveSpan {
  employeeId: string
  startDate: string
  endDate: string
  status: string
}

const LEGEND: Array<{ kind: CellKind; label: string; dot: string }> = [
  { kind: 'present', label: 'Working', dot: classes.dotPresent },
  { kind: 'live', label: 'Present', dot: classes.dotLive },
  { kind: 'half', label: 'Half day', dot: classes.dotHalf },
  { kind: 'leave', label: 'On leave', dot: classes.dotLeave },
  { kind: 'leave-present', label: 'Leave, worked', dot: classes.dotLeavePresent },
  { kind: 'incomplete', label: 'No checkout', dot: classes.dotIncomplete },
  { kind: 'absent', label: 'Absent', dot: classes.dotAbsent },
  { kind: 'holiday', label: 'Holiday', dot: classes.dotHoliday },
]

const EMPTY_FILTERS: WorkRecordsFilterState = {
  search: '',
  departmentId: 'all',
  teamId: 'all',
  statuses: [],
}

function initials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

function avatarTone(id: string): (typeof AVATAR_TONES)[number] {
  let hash = 0
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0
  return AVATAR_TONES[hash % AVATAR_TONES.length]
}

function avatarClass(tone: (typeof AVATAR_TONES)[number]): string {
  switch (tone) {
    case 'teal':
      return classes.toneTeal
    case 'violet':
      return classes.toneViolet
    case 'orange':
      return classes.toneOrange
    case 'cyan':
      return classes.toneCyan
    case 'grape':
      return classes.toneGrape
    default:
      return classes.toneBlue
  }
}

function cellClass(kind: CellKind): string {
  switch (kind) {
    case 'present':
      return classes.cellPresent
    case 'live':
      return classes.cellLive
    case 'half':
      return classes.cellHalf
    case 'leave':
      return classes.cellLeave
    case 'leave-present':
      return classes.cellLeavePresent
    case 'incomplete':
      return classes.cellIncomplete
    case 'absent':
      return classes.cellAbsent
    case 'holiday':
      return classes.cellHoliday
    default:
      return ''
  }
}

async function fetchPage<T>(path: string): Promise<T[]> {
  const first = await api.get<PageResponse<T>>(path)
  const rows = [...first.data]
  const pages = Math.min(first.meta.totalPages ?? 1, 6)
  for (let page = 1; page < pages; page++) {
    const joiner = path.includes('?') ? '&' : '?'
    const next = await api.get<PageResponse<T>>(`${path}${joiner}page=${page}`)
    rows.push(...next.data)
  }
  return rows
}

function matchesSearch(employee: EmployeeListItem, search: string): boolean {
  const needle = search.trim().toLowerCase()
  if (!needle) return true
  const full = `${employee.firstName} ${employee.lastName}`.toLowerCase()
  const reverse = `${employee.lastName} ${employee.firstName}`.toLowerCase()
  return (
    employee.firstName.toLowerCase().includes(needle) ||
    employee.lastName.toLowerCase().includes(needle) ||
    full.includes(needle) ||
    reverse.includes(needle) ||
    employee.employeeNumber.toLowerCase().includes(needle)
  )
}

function employeeHasStatus(
  employeeId: string,
  days: string[],
  today: string,
  statuses: AttendanceFilterStatus[],
  recordByKey: Map<string, AttendanceRecord>,
  holidayByDate: Map<string, string>,
  onLeave: (employeeId: string, day: string) => boolean,
): boolean {
  if (statuses.length === 0) return true
  for (const day of days) {
    const kind = classifyDay(
      day,
      today,
      onLeave(employeeId, day),
      holidayByDate.has(day),
      recordByKey.get(`${employeeId}|${day}`),
    )
    if (statuses.includes(kind as AttendanceFilterStatus)) return true
  }
  return false
}

export function OrganizationMonthBoard() {
  const { user, hasRole } = useAuth()
  const queryClient = useQueryClient()
  const canManageHolidays = hasRole(...HOLIDAY_ADMIN_ROLES)
  const now = new Date()
  const [cursor, setCursor] = useState({ year: now.getFullYear(), monthIndex: now.getMonth() })
  const [filters, setFilters] = useState<WorkRecordsFilterState>(EMPTY_FILTERS)
  const [debouncedSearch] = useDebouncedValue(filters.search, 300)
  const [page, setPage] = useState(0)
  const [holidayMode, setHolidayMode] = useState<'create' | 'edit'>('create')
  const [holidayOpen, setHolidayOpen] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<HolidayItem | null>(null)
  const [drawer, setDrawer] = useState<
    | { type: 'employee'; employeeId: string }
    | { type: 'day'; employeeId: string; day: string; fromEmployee?: boolean }
    | null
  >(null)

  const from = isoDate(cursor.year, cursor.monthIndex, 1)
  const lastDay = new Date(cursor.year, cursor.monthIndex + 1, 0).getDate()
  const to = isoDate(cursor.year, cursor.monthIndex, lastDay)
  const days = Array.from({ length: lastDay }, (_, index) => isoDate(cursor.year, cursor.monthIndex, index + 1))
  const today = todayIso()

  const employeesQuery = useQuery({
    queryKey: ['attendance', 'month-board', 'employees'],
    queryFn: () => fetchPage<EmployeeListItem>('/employees?size=100&status=ACTIVE&sort=lastName,asc'),
  })
  const recordsQuery = useQuery({
    queryKey: ['attendance', 'month-board', 'records', from, to],
    queryFn: async () => {
      const first = await fetchAdminAttendance({ page: 0, size: 200, from, to, sort: 'workDate,asc' })
      const rows = [...first.data]
      const pages = Math.min(first.meta.totalPages ?? 1, 8)
      for (let next = 1; next < pages; next++) {
        const more = await fetchAdminAttendance({ page: next, size: 200, from, to, sort: 'workDate,asc' })
        rows.push(...more.data)
      }
      return rows
    },
  })
  const leaveQuery = useQuery({
    queryKey: ['attendance', 'month-board', 'leave'],
    queryFn: () => fetchPage<LeaveSpan>('/leave/requests?size=200&status=APPROVED'),
  })
  const holidayQuery = useQuery({
    queryKey: ['attendance', 'month-board', 'holidays'],
    queryFn: fetchHolidays,
  })
  const departmentsQuery = useDepartmentsQuery({ activeOnly: true })
  const teamsQuery = useTeamsQuery()

  const orgWide = hasRole(...ORG_WIDE_ROLES)

  const leaveByEmployee = useMemo(() => {
    const map = new Map<string, LeaveSpan[]>()
    for (const leave of leaveQuery.data ?? []) {
      const list = map.get(leave.employeeId) ?? []
      list.push(leave)
      map.set(leave.employeeId, list)
    }
    return map
  }, [leaveQuery.data])

  const recordByKey = useMemo(() => {
    const map = new Map<string, AttendanceRecord>()
    for (const record of recordsQuery.data ?? []) {
      map.set(`${record.employeeId}|${record.workDate}`, record)
    }
    return map
  }, [recordsQuery.data])

  const holidayByDate = useMemo(() => {
    const map = new Map<string, HolidayItem>()
    for (const holiday of holidayQuery.data ?? []) {
      if (holiday.holidayDate) map.set(holiday.holidayDate, holiday)
    }
    return map
  }, [holidayQuery.data])

  function onLeave(employeeId: string, day: string): boolean {
    return (leaveByEmployee.get(employeeId) ?? []).some(
      (leave) => leave.startDate <= day && leave.endDate >= day,
    )
  }

  const departmentNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const department of departmentsQuery.data?.data ?? []) {
      map.set(department.id, department.name)
    }
    return map
  }, [departmentsQuery.data])

  const teamNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const team of teamsQuery.data?.data ?? []) {
      map.set(team.id, team.name)
    }
    return map
  }, [teamsQuery.data])

  const scopedPeople = useMemo(() => {
    const people = (employeesQuery.data ?? []).filter((employee) => employee.status === 'ACTIVE')
    const visible = orgWide
      ? people
      : people.filter((employee) => employee.id === user?.employeeId || employee.managerId === user?.employeeId)
    return [...visible]
      .map((employee) => ({
        ...employee,
        departmentName: employee.departmentName ?? (employee.departmentId ? departmentNameById.get(employee.departmentId) ?? null : null),
        teamName: employee.teamName ?? (employee.teamId ? teamNameById.get(employee.teamId) ?? null : null),
      }))
      .sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`))
  }, [departmentNameById, employeesQuery.data, orgWide, teamNameById, user?.employeeId])

  const departments = useMemo(() => {
    const used = new Set(
      scopedPeople.map((employee) => employee.departmentId).filter((id): id is string => Boolean(id)),
    )
    return [...departmentNameById.entries()]
      .filter(([id]) => used.has(id))
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [departmentNameById, scopedPeople])

  const teams = useMemo(() => {
    const used = new Set(scopedPeople.map((employee) => employee.teamId).filter((id): id is string => Boolean(id)))
    return [...teamNameById.entries()]
      .filter(([id]) => used.has(id))
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [scopedPeople, teamNameById])

  const roster = useMemo(() => {
    return scopedPeople.filter((employee) => {
      if (!matchesSearch(employee, debouncedSearch)) return false
      if (filters.departmentId !== 'all' && employee.departmentId !== filters.departmentId) return false
      if (filters.teamId !== 'all' && employee.teamId !== filters.teamId) return false
      return employeeHasStatus(
        employee.id,
        days,
        today,
        filters.statuses,
        recordByKey,
        new Map([...holidayByDate.entries()].map(([date, holiday]) => [date, holiday.name])),
        onLeave,
      )
    })
  }, [days, debouncedSearch, filters.departmentId, filters.statuses, filters.teamId, holidayByDate, recordByKey, scopedPeople, today])

  const summary = useMemo(() => {
    const ids = new Set(roster.map((employee) => employee.id))
    let netSeconds = 0
    let breakSeconds = 0
    for (const record of recordsQuery.data ?? []) {
      if (!ids.has(record.employeeId)) continue
      netSeconds += record.netWorkSeconds ?? 0
      breakSeconds += record.totalBreakSeconds ?? 0
    }
    let onLeaveCount = 0
    for (const employee of roster) {
      const spans = leaveByEmployee.get(employee.id) ?? []
      if (spans.some((leave) => leave.startDate <= to && leave.endDate >= from)) onLeaveCount += 1
    }
    return { employees: roster.length, netSeconds, breakSeconds, onLeave: onLeaveCount }
  }, [from, leaveByEmployee, recordsQuery.data, roster, to])

  const pageCount = Math.max(1, Math.ceil(roster.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const visibleRoster = roster.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const isLoading =
    employeesQuery.isLoading || recordsQuery.isLoading || leaveQuery.isLoading || holidayQuery.isLoading
  const isError = employeesQuery.isError || recordsQuery.isError || leaveQuery.isError || holidayQuery.isError
  const error = employeesQuery.error ?? recordsQuery.error ?? leaveQuery.error ?? holidayQuery.error
  const figuresReady = !employeesQuery.isLoading && !recordsQuery.isLoading && !leaveQuery.isLoading

  const matrixRef = useRef<HTMLDivElement>(null)
  const scrolledToToday = useRef(false)

  useLayoutEffect(() => {
    scrolledToToday.current = false
  }, [cursor.year, cursor.monthIndex])

  useLayoutEffect(() => {
    if (scrolledToToday.current || isLoading) return
    const wrap = matrixRef.current
    if (!wrap) return
    scrolledToToday.current = true
    const target = wrap.querySelector<HTMLElement>('[data-today="true"]')
    if (!target) return
    const nameHead = wrap.querySelector<HTMLElement>('thead th:nth-child(1)')
    const idHead = wrap.querySelector<HTMLElement>('thead th:nth-child(2)')
    const sticky = (nameHead?.getBoundingClientRect().width ?? 0) + (idHead?.getBoundingClientRect().width ?? 0)
    const wrapBox = wrap.getBoundingClientRect()
    const cellBox = target.getBoundingClientRect()
    const cellLeft = cellBox.left - wrapBox.left + wrap.scrollLeft
    const view = wrap.clientWidth - sticky
    wrap.scrollLeft = Math.max(0, cellLeft - sticky - Math.max(0, (view - cellBox.width) / 2))
  }, [isLoading, visibleRoster.length])

  const selectedEmployeeId = drawer?.employeeId ?? null
  const selectedDay = drawer?.type === 'day' ? drawer.day : null
  const selectedEmployee = scopedPeople.find((employee) => employee.id === selectedEmployeeId) ?? null
  const selectedHoliday = selectedDay ? holidayByDate.get(selectedDay) : undefined
  const selectedRecord =
    selectedEmployeeId && selectedDay ? recordByKey.get(`${selectedEmployeeId}|${selectedDay}`) : undefined
  const selectedKind =
    selectedEmployeeId && selectedDay
      ? classifyDay(
          selectedDay,
          today,
          onLeave(selectedEmployeeId, selectedDay),
          Boolean(selectedHoliday),
          selectedRecord,
        )
      : null

  const employeeMonthRows =
    selectedEmployee && drawer?.type === 'employee'
      ? buildEmployeeMonthRows(
          days,
          today,
          selectedEmployee.id,
          recordByKey,
          new Map([...holidayByDate.entries()].map(([date, holiday]) => [date, holiday.name])),
          onLeave,
        )
      : []

  function changeMonth(delta: number) {
    setCursor((current) => shiftMonth(current.year, current.monthIndex, delta))
    setPage(0)
  }

  function updateFilters(next: WorkRecordsFilterState) {
    setFilters(next)
    setPage(0)
  }

  function refreshHolidays() {
    void queryClient.invalidateQueries({ queryKey: ['attendance', 'month-board', 'holidays'] })
  }

  function exportMonth(kind: WorkRecordsFileKind) {
    const header = ['Employee', 'Employee ID', 'Department', 'Date', 'Status', 'Check in', 'Check out', 'Worked', 'Break']
    const lines = roster.flatMap((employee) =>
      days.map((day) => {
        const record = recordByKey.get(`${employee.id}|${day}`)
        const holiday = holidayByDate.get(day)
        const kindForDay = classifyDay(day, today, onLeave(employee.id, day), Boolean(holiday), record)
        const status = holiday && kindForDay === 'holiday' ? `Holiday · ${holiday.name}` : statusName(kindForDay)
        return [
          `${employee.firstName} ${employee.lastName}`,
          employee.employeeNumber,
          employee.departmentName ?? '',
          day,
          status,
          clock(record?.checkInAt),
          clock(record?.checkOutAt),
          durationLabel(record?.netWorkSeconds),
          durationLabel(record?.totalBreakSeconds),
        ]
      }),
    )
    downloadWorkRecords([header, ...lines], from.slice(0, 7), kind)
  }

  return (
    <>
      <PageHeader
        title="Work records"
        description="A month at a glance for everyone you can see."
        actions={
          <div className={classes.filters}>
            {canManageHolidays ? (
              <Button
                variant="default"
                size="xs"
                leftSection={<Plus size={14} />}
                onClick={() => {
                  setHolidayMode('create')
                  setEditingHoliday(null)
                  setHolidayOpen(true)
                }}
              >
                Add holiday
              </Button>
            ) : null}
            <div className={classes.monthSwitch}>
              <ActionIcon variant="default" size="md" radius="md" aria-label="Previous month" onClick={() => changeMonth(-1)}>
                <ChevronLeft size={16} />
              </ActionIcon>
              <span className={classes.monthLabel}>
                <CalendarDays size={15} aria-hidden />
                {monthLabel(cursor.year, cursor.monthIndex)}
              </span>
              <ActionIcon variant="default" size="md" radius="md" aria-label="Next month" onClick={() => changeMonth(1)}>
                <ChevronRight size={16} />
              </ActionIcon>
            </div>
          </div>
        }
      />

      <div className={classes.statGrid}>
        <article className={classes.statCard}>
          <span className={`${classes.statIcon} ${classes.statEmployees}`} aria-hidden>
            <Users size={18} />
          </span>
          <div>
            <p className={classes.statLabel}>Total employees</p>
            <p className={classes.statValue}>{employeesQuery.isLoading ? '—' : summary.employees}</p>
          </div>
        </article>
        <article className={classes.statCard}>
          <span className={`${classes.statIcon} ${classes.statHours}`} aria-hidden>
            <Clock3 size={18} />
          </span>
          <div>
            <p className={classes.statLabel}>Total worked hours</p>
            <p className={classes.statValue}>{figuresReady ? durationOrZero(summary.netSeconds) : '—'}</p>
          </div>
        </article>
        <article className={classes.statCard}>
          <span className={`${classes.statIcon} ${classes.statLeave}`} aria-hidden>
            <CalendarDays size={18} />
          </span>
          <div>
            <p className={classes.statLabel}>On leave</p>
            <p className={classes.statValue}>{figuresReady ? summary.onLeave : '—'}</p>
          </div>
        </article>
        <article className={classes.statCard}>
          <span className={`${classes.statIcon} ${classes.statBreak}`} aria-hidden>
            <Pause size={18} />
          </span>
          <div>
            <p className={classes.statLabel}>Break time</p>
            <p className={classes.statValue}>{figuresReady ? durationOrZero(summary.breakSeconds) : '—'}</p>
          </div>
        </article>
      </div>

      <section className={classes.history} aria-label="Monthly attendance">
        <div className={classes.historyHead}>
          <WorkRecordsFilters
            value={filters}
            departments={departments}
            teams={teams}
            onChange={updateFilters}
            onClear={() => updateFilters(EMPTY_FILTERS)}
          />
        </div>

        <QueryState
          isLoading={isLoading}
          isError={isError}
          error={error}
          onRetry={() => {
            void employeesQuery.refetch()
            void recordsQuery.refetch()
            void leaveQuery.refetch()
            void holidayQuery.refetch()
          }}
          isEmpty={!isLoading && !isError && roster.length === 0}
          emptyTitle="No people match these filters"
          emptyDescription="Try a different name, department, team, or attendance status."
        >
          <div className={classes.matrixWrap} ref={matrixRef}>
            <table className={classes.matrix}>
              <thead>
                <tr>
                  <th className={classes.nameHead}>Employee</th>
                  <th className={classes.idHead}>Emp ID</th>
                  {days.map((day) => {
                    const isToday = day === today
                    return (
                      <th
                        key={day}
                        data-today={isToday ? 'true' : undefined}
                        className={`${classes.dayHead} ${isWeekend(day) ? classes.weekendCol : ''} ${isToday ? classes.todayCol : ''}`}
                      >
                        <span className={classes.dayDow}>{weekdayShort(day)}</span>
                        <span className={classes.dayNum}>{Number(day.slice(-2))}</span>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {visibleRoster.map((employee) => (
                  <tr key={employee.id}>
                    <th className={classes.nameCell} scope="row">
                      <button
                        type="button"
                        className={classes.personButton}
                        onClick={() => setDrawer({ type: 'employee', employeeId: employee.id })}
                      >
                        <span className={classes.person}>
                          <span className={`${classes.avatar} ${avatarClass(avatarTone(employee.id))}`} aria-hidden>
                            {initials(employee.firstName, employee.lastName)}
                          </span>
                          <span className={classes.personName}>
                            {employee.firstName} {employee.lastName}
                          </span>
                        </span>
                      </button>
                    </th>
                    <td className={classes.idCell}>{employee.employeeNumber}</td>
                    {days.map((day) => {
                      const record = recordByKey.get(`${employee.id}|${day}`)
                      const holiday = holidayByDate.get(day)
                      const kind = classifyDay(day, today, onLeave(employee.id, day), Boolean(holiday), record)
                      const label = cellLabel(kind)
                      return (
                        <td
                          key={day}
                          className={`${classes.matrixCell} ${kind === 'weekend' ? classes.weekendCol : ''} ${day === today ? classes.todayCol : ''}`}
                        >
                          {label ? (
                            <button
                              type="button"
                              className={`${classes.cell} ${classes.cellButton} ${cellClass(kind)}`}
                              title={holiday ? `Holiday · ${holiday.name}` : statusName(kind)}
                              onClick={() => setDrawer({ type: 'day', employeeId: employee.id, day })}
                            >
                              {label}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={`${classes.cellBlank} ${classes.cellButton}`}
                              aria-label={`${employee.firstName} ${employee.lastName} on ${day}`}
                              onClick={() => setDrawer({ type: 'day', employeeId: employee.id, day })}
                            />
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>

        <div className={classes.boardFoot}>
          <div className={classes.legend}>
            {LEGEND.map((item) => (
              <span key={item.kind} className={classes.legendItem}>
                <span className={`${classes.legendDot} ${item.dot}`} aria-hidden />
                {item.label}
              </span>
            ))}
          </div>
          <div className={classes.boardActions}>
            {pageCount > 1 ? (
              <div className={classes.pageButtons}>
                <ActionIcon
                  variant="default"
                  size="sm"
                  aria-label="Previous page"
                  disabled={safePage <= 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  <ChevronLeft size={16} />
                </ActionIcon>
                <ActionIcon
                  variant="default"
                  size="sm"
                  aria-label="Next page"
                  disabled={safePage + 1 >= pageCount}
                  onClick={() => setPage(safePage + 1)}
                >
                  <ChevronRight size={16} />
                </ActionIcon>
              </div>
            ) : null}
            <Menu position="bottom-end" shadow="md" width={180}>
              <Menu.Target>
                <Button
                  variant="default"
                  size="xs"
                  leftSection={<Download size={14} />}
                  rightSection={<ChevronDown size={14} />}
                  disabled={isLoading || isError || roster.length === 0}
                >
                  Export
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item onClick={() => exportMonth('xlsx')}>Excel (.xlsx)</Menu.Item>
                <Menu.Item onClick={() => exportMonth('csv')}>CSV (.csv)</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </div>
        </div>
      </section>

      <EmployeeMonthDrawer
        opened={drawer?.type === 'employee'}
        employee={selectedEmployee}
        monthLabel={monthLabel(cursor.year, cursor.monthIndex)}
        rows={employeeMonthRows}
        onClose={() => setDrawer(null)}
        onOpenDay={(day) =>
          selectedEmployeeId
            ? setDrawer({ type: 'day', employeeId: selectedEmployeeId, day, fromEmployee: true })
            : undefined
        }
      />

      <DayDetailDrawer
        opened={drawer?.type === 'day' && Boolean(selectedKind)}
        employee={selectedEmployee}
        day={selectedDay}
        kind={selectedKind}
        record={selectedRecord}
        holidayName={selectedHoliday?.name}
        holidayDescription={selectedHoliday?.description}
        leaveSpans={
          selectedEmployeeId && selectedDay
            ? (leaveByEmployee.get(selectedEmployeeId) ?? []).filter(
                (leave) => leave.startDate <= selectedDay && leave.endDate >= selectedDay,
              )
            : []
        }
        canManageHolidays={canManageHolidays}
        onClose={() => {
          if (drawer?.type === 'day' && drawer.fromEmployee) {
            setDrawer({ type: 'employee', employeeId: drawer.employeeId })
            return
          }
          setDrawer(null)
        }}
        onEditHoliday={
          selectedHoliday
            ? () => {
                setHolidayMode('edit')
                setEditingHoliday(selectedHoliday)
                setHolidayOpen(true)
              }
            : undefined
        }
      />

      <HolidayManageDrawer
        opened={holidayOpen}
        mode={holidayMode}
        initial={editingHoliday}
        defaultDate={today >= from && today <= to ? today : from}
        onClose={() => setHolidayOpen(false)}
        onSaved={refreshHolidays}
        onDeleted={refreshHolidays}
      />
    </>
  )
}

export { classifyDay } from '../workRecordsClassification'
