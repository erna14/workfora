import type { AttendanceRecord } from '@/features/attendance/types'
import classes from './pages/OrganizationAttendancePage.module.css'
import type { RecordTab } from './types'

export function parseWorkDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

export function formatToday(value?: string): string {
  const date = value ? parseWorkDate(value) : new Date()
  if (!date) return value || '—'
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date)
}

export function dayParts(value: string): { weekday: string; date: string } {
  const date = parseWorkDate(value)
  if (!date) return { weekday: '', date: value || '—' }
  return {
    weekday: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date),
    date: new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(date),
  }
}

export function clock(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(date)
}

export function hoursLabel(seconds: number | null): string {
  if (seconds == null) return '—'
  const total = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (hours === 0) return `${minutes}m`
  if (minutes === 0) return `${hours}h`
  return `${hours}h ${minutes}m`
}

export function minutesLabel(prefix: string, minutes: number): string {
  if (minutes < 60) return `${prefix} ${minutes}m`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${prefix} ${hours}h` : `${prefix} ${hours}h ${rest}m`
}

export function initials(name: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function statusText(record: AttendanceRecord): string {
  if (record.missingCheckout) return 'Missing checkout'
  switch (record.sessionState) {
    case 'WORKING':
      return 'Working'
    case 'ON_BREAK':
      return 'On break'
    case 'COMPLETED':
      return 'Completed'
    default:
      return 'Open'
  }
}

export function statusClass(record: AttendanceRecord): string {
  if (record.missingCheckout) return classes.pillMissing
  switch (record.sessionState) {
    case 'WORKING':
      return classes.pillWorking
    case 'ON_BREAK':
      return classes.pillBreak
    case 'COMPLETED':
      return classes.pillDone
    default:
      return classes.pillIdle
  }
}

export function flags(record: AttendanceRecord): Array<{ label: string; tone: 'late' | 'early' | 'ot' }> {
  const items: Array<{ label: string; tone: 'late' | 'early' | 'ot' }> = []
  if (record.late) items.push({ label: minutesLabel('Late', record.lateMinutes), tone: 'late' })
  if (record.earlyDeparture) items.push({ label: minutesLabel('Early', record.earlyDepartureMinutes), tone: 'early' })
  if (record.overtime) items.push({ label: minutesLabel('OT', record.overtimeMinutes), tone: 'ot' })
  return items
}

export function flagClass(tone: 'late' | 'early' | 'ot'): string {
  if (tone === 'late') return classes.noteLate
  if (tone === 'early') return classes.noteEarly
  return classes.noteOt
}

export function isoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function currentWeekRange(now = new Date()): [string, string] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const weekday = start.getDay()
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday
  start.setDate(start.getDate() + mondayOffset)
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  return [isoDate(start), isoDate(end)]
}

export function monthBounds(year: number, monthIndex: number): { from: string; to: string; label: string } {
  const from = isoDate(new Date(year, monthIndex, 1))
  const to = isoDate(new Date(year, monthIndex + 1, 0))
  const label = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(year, monthIndex, 1),
  )
  return { from, to, label }
}

/** Monday–Friday dates in the month, skipping holidays. Stops at `through` when set. */
export function workingDays(year: number, monthIndex: number, holidays: Set<string>, through?: string): string[] {
  const last = new Date(year, monthIndex + 1, 0).getDate()
  const days: string[] = []
  for (let day = 1; day <= last; day += 1) {
    const date = new Date(year, monthIndex, day)
    const iso = isoDate(date)
    if (through && iso > through) break
    const weekday = date.getDay()
    if (weekday === 0 || weekday === 6) continue
    if (holidays.has(iso)) continue
    days.push(iso)
  }
  return days
}

export function peopleLabel(count: number): string {
  return count === 1 ? 'employee' : 'employees'
}

export function workedLabel(record: AttendanceRecord): string {
  if (
    record.netWorkSeconds == null &&
    (record.sessionState === 'WORKING' || record.sessionState === 'ON_BREAK')
  ) {
    return 'In progress'
  }
  return hoursLabel(record.netWorkSeconds)
}

export function formatShortRange(range: [string, string]): string {
  const format = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
  const start = new Date(`${range[0]}T00:00:00`)
  const end = new Date(`${range[1]}T00:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return ''
  return `${format.format(start)} – ${format.format(end)}`
}

export function matchesTab(record: AttendanceRecord, tab: RecordTab): boolean {
  if (tab === 'all') return true
  if (tab === 'MISSING') return record.missingCheckout
  return record.sessionState === tab
}

export function downloadCsv(rows: AttendanceRecord[], departmentByEmployee: Map<string, string>) {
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
