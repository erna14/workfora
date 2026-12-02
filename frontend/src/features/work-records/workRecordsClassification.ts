import type { AttendanceRecord } from '@/features/attendance/types'

export const HALF_DAY_SECONDS = 4 * 60 * 60

export type CellKind =
  | 'empty'
  | 'weekend'
  | 'holiday'
  | 'leave'
  | 'leave-present'
  | 'present'
  | 'half'
  | 'live'
  | 'incomplete'
  | 'absent'

export type AttendanceFilterStatus =
  | 'present'
  | 'live'
  | 'half'
  | 'leave'
  | 'leave-present'
  | 'incomplete'
  | 'absent'
  | 'holiday'

export const ATTENDANCE_STATUS_FILTERS: Array<{ value: AttendanceFilterStatus; label: string }> = [
  { value: 'present', label: 'Working' },
  { value: 'live', label: 'Present' },
  { value: 'half', label: 'Half day' },
  { value: 'leave', label: 'On leave' },
  { value: 'leave-present', label: 'Leave worked' },
  { value: 'incomplete', label: 'Missing checkout' },
  { value: 'absent', label: 'Absent' },
  { value: 'holiday', label: 'Holiday' },
]

export function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function isoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`
}

export function todayIso(): string {
  const now = new Date()
  return isoDate(now.getFullYear(), now.getMonth(), now.getDate())
}

export function weekdayIndex(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1).getDay()
}

export function isWeekend(iso: string): boolean {
  const day = weekdayIndex(iso)
  return day === 0 || day === 6
}

export function monthLabel(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(year, monthIndex, 1),
  )
}

export function weekdayShort(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(
    new Date(year, (month ?? 1) - 1, day ?? 1),
  )
}

export function shiftMonth(year: number, monthIndex: number, delta: number): { year: number; monthIndex: number } {
  const next = new Date(year, monthIndex + delta, 1)
  return { year: next.getFullYear(), monthIndex: next.getMonth() }
}

export function classifyDay(
  day: string,
  today: string,
  onLeave: boolean,
  holiday: boolean,
  record?: AttendanceRecord,
): CellKind {
  if (holiday) return 'holiday'
  if (isWeekend(day)) return 'weekend'
  if (day > today) return 'empty'
  if (onLeave && record?.checkInAt) return 'leave-present'
  if (onLeave) return 'leave'
  if (!record?.checkInAt) return day === today ? 'empty' : 'absent'
  if (record.sessionState === 'WORKING' || record.sessionState === 'ON_BREAK') return 'live'
  if (record.missingCheckout) return 'incomplete'
  if (record.netWorkSeconds != null && record.netWorkSeconds > 0 && record.netWorkSeconds < HALF_DAY_SECONDS) {
    return 'half'
  }
  return 'present'
}

export function cellLabel(kind: CellKind): string {
  switch (kind) {
    case 'present':
    case 'live':
      return 'P'
    case 'half':
      return 'HP'
    case 'leave':
      return 'L'
    case 'leave-present':
      return 'LP'
    case 'incomplete':
      return '!'
    case 'absent':
      return 'A'
    case 'holiday':
      return 'H'
    default:
      return ''
  }
}

export function statusName(kind: CellKind): string {
  switch (kind) {
    case 'present':
      return 'Working'
    case 'live':
      return 'Present'
    case 'half':
      return 'Half day'
    case 'leave':
      return 'On leave'
    case 'leave-present':
      return 'Leave, worked'
    case 'incomplete':
      return 'No checkout'
    case 'absent':
      return 'Absent'
    case 'holiday':
      return 'Holiday'
    case 'weekend':
      return 'Weekend'
    default:
      return ''
  }
}

export function clock(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(date)
}

export function durationLabel(totalSeconds?: number | null): string {
  if (totalSeconds == null || totalSeconds <= 0) return ''
  const safe = Math.round(totalSeconds)
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  return `${hours}:${pad(minutes)}`
}

export function durationOrZero(totalSeconds?: number | null): string {
  return durationLabel(totalSeconds) || '0:00'
}

export function cellTitle(kind: CellKind, record?: AttendanceRecord, holidayName?: string): string {
  if (kind === 'weekend') return 'Weekend'
  if (kind === 'holiday') return holidayName ? `Holiday · ${holidayName}` : 'Holiday'
  if (kind === 'leave') return 'Approved leave'
  if (kind === 'leave-present') return 'Approved leave, and they also checked in'
  if (kind === 'absent') return 'No attendance on this working day'
  if (kind === 'empty') return ''
  const inn = clock(record?.checkInAt)
  const out = clock(record?.checkOutAt)
  const span = inn ? `${inn}${out ? ` – ${out}` : ''}` : ''
  if (kind === 'live') return span ? `Still in · ${span}` : 'Still in'
  if (kind === 'incomplete') return span ? `Missing checkout · ${span}` : 'Missing checkout'
  if (kind === 'half') return span ? `Half day · ${span}` : 'Half day'
  return span ? `Present · ${span}` : 'Present'
}

export function attendanceFlags(record?: AttendanceRecord): string[] {
  if (!record) return []
  const flags: string[] = []
  if (record.late) flags.push(record.lateMinutes > 0 ? `Late ${record.lateMinutes}m` : 'Late')
  if (record.overtime) flags.push(record.overtimeMinutes > 0 ? `OT ${record.overtimeMinutes}m` : 'Overtime')
  if (record.earlyDeparture) {
    flags.push(record.earlyDepartureMinutes > 0 ? `Early ${record.earlyDepartureMinutes}m` : 'Early departure')
  }
  if (record.missingCheckout) flags.push('Missing checkout')
  return flags
}
