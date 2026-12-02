import type { AttendanceRecord } from '@/features/attendance/types'
import classes from './pages/OrganizationAttendancePage.module.css'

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

export function flags(record: AttendanceRecord): string[] {
  const items: string[] = []
  if (record.late) items.push(minutesLabel('Late', record.lateMinutes))
  if (record.overtime) items.push(minutesLabel('OT', record.overtimeMinutes))
  if (record.earlyDeparture) items.push(minutesLabel('Early', record.earlyDepartureMinutes))
  return items
}
