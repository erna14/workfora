import { Button, Text, TextInput } from '@mantine/core'
import { QueryState } from '@/components/ui/QueryState'
import type { AttendanceRecord } from '../types'
import classes from '../pages/AttendancePage.module.css'

interface MyAttendanceHistoryProps {
  rows: AttendanceRecord[]
  from: string
  to: string
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
  isLoading: boolean
  isError: boolean
  error: unknown
  onRetry: () => void
  page: number
  totalElements?: number
  totalPages?: number
  onPageChange: (page: number) => void
}

function parseWorkDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

function dayParts(value: string): { weekday: string; date: string } {
  const date = parseWorkDate(value)
  if (!date) return { weekday: '', date: value || '—' }
  return {
    weekday: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date),
    date: new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(date),
  }
}

function clock(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(date)
}

function hoursLabel(seconds: number | null): string {
  if (seconds == null) return '—'
  const total = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (hours === 0) return `${minutes}m`
  if (minutes === 0) return `${hours}h`
  return `${hours}h ${minutes}m`
}

function minutesLabel(prefix: string, minutes: number): string {
  if (minutes < 60) return `${prefix} ${minutes}m`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${prefix} ${hours}h` : `${prefix} ${hours}h ${rest}m`
}

function statusText(record: AttendanceRecord): string {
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

function statusClass(record: AttendanceRecord): string {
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

function flags(record: AttendanceRecord): string[] {
  const items: string[] = []
  if (record.late) items.push(minutesLabel('Late', record.lateMinutes))
  if (record.overtime) items.push(minutesLabel('OT', record.overtimeMinutes))
  if (record.earlyDeparture) items.push(minutesLabel('Early', record.earlyDepartureMinutes))
  return items
}

export function MyAttendanceHistory({
  rows,
  from,
  to,
  onFromChange,
  onToChange,
  isLoading,
  isError,
  error,
  onRetry,
  page,
  totalElements,
  totalPages,
  onPageChange,
}: MyAttendanceHistoryProps) {
  return (
    <section className={classes.history} aria-label="My history">
      <div className={classes.historyHead}>
        <div>
          <h2 className={classes.historyTitle}>History</h2>
          <p className={classes.historyHint}>Your past sessions, newest first.</p>
        </div>
        <div className={classes.filters}>
          <TextInput
            type="date"
            aria-label="From"
            size="xs"
            value={from}
            onChange={(event) => onFromChange(event.currentTarget.value)}
            w={138}
          />
          <TextInput
            type="date"
            aria-label="To"
            size="xs"
            value={to}
            onChange={(event) => onToChange(event.currentTarget.value)}
            w={138}
          />
        </div>
      </div>

      <QueryState
        isLoading={isLoading}
        isError={isError}
        error={error}
        onRetry={onRetry}
        isEmpty={!isLoading && !isError && rows.length === 0}
        emptyTitle="No sessions in this range"
        emptyDescription="Adjust the dates or check in to start a record."
      >
        <ul className={classes.dayList}>
          {rows.map((record) => {
            const day = dayParts(record.workDate)
            const notes = flags(record)
            return (
              <li key={record.id} className={classes.day}>
                <div className={classes.dayDate}>
                  <span className={classes.weekday}>{day.weekday}</span>
                  <span className={classes.dayLabel}>{day.date}</span>
                </div>
                <div className={classes.span}>
                  <span className={classes.spanTimes}>
                    {clock(record.checkInAt)}
                    <span className={classes.arrow} aria-hidden>
                      →
                    </span>
                    {clock(record.checkOutAt)}
                  </span>
                  <span className={classes.spanMeta}>Break {hoursLabel(record.totalBreakSeconds)}</span>
                </div>
                <div className={classes.net}>
                  {record.netWorkSeconds == null &&
                  (record.sessionState === 'WORKING' || record.sessionState === 'ON_BREAK')
                    ? 'In progress'
                    : hoursLabel(record.netWorkSeconds)}
                </div>
                <div className={classes.dayStatus}>
                  <span className={`${classes.pill} ${statusClass(record)}`}>
                    {statusText(record)}
                  </span>
                  {notes.map((note) => (
                    <span key={note} className={classes.note}>
                      {note}
                    </span>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      </QueryState>

      <div className={classes.pagination}>
        <Text size="xs" c="dimmed">
          {totalElements != null
            ? `${totalElements} session${totalElements === 1 ? '' : 's'}`
            : null}
        </Text>
        <div className={classes.pageButtons}>
          <Button variant="default" size="xs" disabled={page <= 0} onClick={() => onPageChange(page - 1)}>
            Previous
          </Button>
          <Button
            variant="default"
            size="xs"
            disabled={totalPages == null || page + 1 >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </section>
  )
}
