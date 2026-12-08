import { useMediaQuery } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { canSeeNavItem, ORGANIZATION_ATTENDANCE_ROLES } from '@/app/layouts/navConfig'
import { useAttendanceOverviewQuery } from '@/features/attendance/hooks'
import { useEmployeesQuery } from '@/features/employees/hooks'
import { useDepartmentsQuery } from '@/features/organization/hooks'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fetchHolidays } from '@/features/work-records/workRecordsHolidays'
import { fetchApprovedLeaveSpans, fetchAttendanceRange } from './api'
import { currentWeekRange, isoDate, matchesTab, monthBounds, workingDays } from './structure'
import type { RecordTab } from './types'

export function useOrganizationAttendanceBoard() {
  const isNarrow = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false })
  const { hasPermission, hasRole } = useAuth()
  const canView = canSeeNavItem(
    { permissions: ['attendance:read'], roles: [...ORGANIZATION_ATTENDANCE_ROLES] },
    hasPermission,
    hasRole,
  )

  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), monthIndex: now.getMonth() }
  })
  const [range, setRange] = useState<[string, string]>(() => currentWeekRange())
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
  const today = isoDate(new Date())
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
    queryFn: fetchApprovedLeaveSpans,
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
    const prevDays = workingDays(
      cursor.monthIndex === 0 ? cursor.year - 1 : cursor.year,
      cursor.monthIndex === 0 ? 11 : cursor.monthIndex - 1,
      holidayDates,
      previous.to,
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

  return {
    canView,
    isNarrow,
    month,
    monthOpen,
    setMonthOpen,
    selectMonth,
    range,
    setRange,
    tab,
    setTab,
    statusOpen,
    setStatusOpen,
    filtersOpen,
    setFiltersOpen,
    search,
    setSearch,
    departmentId,
    setDepartmentId,
    page,
    setPage,
    pageSize,
    setPageSize,
    departments,
    departmentByEmployee,
    overviewQuery,
    recordsQuery,
    employeesQuery,
    filtered,
    pageRows,
    pageCount,
    safePage,
    showingFrom,
    showingTo,
    onLeaveToday,
    monthHours,
    glance,
    figuresReady: !recordsQuery.isLoading && !employeesQuery.isLoading,
    filtersActive: search.trim().length > 0 || departmentId !== 'all',
  }
}

export type OrganizationAttendanceBoard = ReturnType<typeof useOrganizationAttendanceBoard>
