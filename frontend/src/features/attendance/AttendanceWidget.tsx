import { Button, Text } from '@mantine/core'
import { Coffee, LogIn, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatDateTime } from '../../utils/format'
import {
  useAttendanceTodayQuery,
  useCheckInMutation,
  useCheckOutMutation,
  useEndBreakMutation,
  useStartBreakMutation,
} from './hooks'
import { computeLiveElapsed, formatDuration, isActiveSession } from './utils'
import classes from './AttendanceWidget.module.css'

function compactLabel(state: string | undefined): string {
  switch (state) {
    case 'WORKING':
      return 'Working'
    case 'ON_BREAK':
      return 'On break'
    case 'COMPLETED':
      return 'Done'
    default:
      return 'Not in'
  }
}

function statusClass(state: string | undefined): string {
  switch (state) {
    case 'WORKING':
      return classes.stateWorking
    case 'ON_BREAK':
      return classes.stateOnBreak
    case 'COMPLETED':
      return classes.stateCompleted
    default:
      return classes.stateNotCheckedIn
  }
}

function clock(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(date)
}

export function AttendanceWidget() {
  const query = useAttendanceTodayQuery()
  const checkIn = useCheckInMutation()
  const checkOut = useCheckOutMutation()
  const startBreak = useStartBreakMutation()
  const endBreak = useEndBreakMutation()
  const [now, setNow] = useState(() => Date.now())

  const state = query.data?.sessionState
  const live = isActiveSession(state)

  useEffect(() => {
    if (!live) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [live])

  const syncedAt = query.dataUpdatedAt || now
  const elapsed = computeLiveElapsed(query.data, now, syncedAt)
  const busy =
    checkIn.isPending || checkOut.isPending || startBreak.isPending || endBreak.isPending
  const record = query.data?.record
  const flag = record?.late
    ? `Late ${record.lateMinutes}m`
    : record?.overtime
      ? `OT ${record.overtimeMinutes}m`
      : null

  return (
    <section
      className={classes.widget}
      data-state={state ?? 'NOT_CHECKED_IN'}
      aria-label="Today's attendance"
    >
      {query.isLoading ? (
        <Text size="sm" c="dimmed">
          Loading today’s session…
        </Text>
      ) : query.isError ? (
        <div className={classes.bar}>
          <Text size="sm" c="dimmed">
            Today’s session didn’t load.
          </Text>
          <Button variant="default" size="xs" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className={classes.bar}>
          <div className={classes.hero}>
            <span className={`${classes.statusPill} ${statusClass(state)}`}>
              <span className={classes.statusDot} aria-hidden />
              {compactLabel(state)}
            </span>
            <p className={classes.timerValue}>{formatDuration(elapsed.net)}</p>
            <p className={classes.timerLabel}>
              {state === 'ON_BREAK' ? 'Net · break running' : 'Net today'}
            </p>
            {flag ? <span className={classes.flag}>{flag}</span> : null}
          </div>

          <div className={classes.stats}>
            <div className={classes.stat}>
              <p className={classes.statLabel}>Checked in</p>
              <p className={classes.statValue} title={formatDateTime(record?.checkInAt)}>
                {clock(record?.checkInAt)}
              </p>
            </div>
            <div className={classes.stat}>
              <p className={classes.statLabel}>Checked out</p>
              <p className={classes.statValue} title={formatDateTime(record?.checkOutAt)}>
                {clock(record?.checkOutAt)}
              </p>
            </div>
            <div className={classes.stat}>
              <p className={classes.statLabel}>Break</p>
              <p className={classes.statValue}>
                {elapsed.breakSeconds > 0 || state === 'ON_BREAK'
                  ? formatDuration(elapsed.breakSeconds)
                  : 'None'}
              </p>
            </div>
          </div>

          <div className={classes.actions}>
            {state === 'NOT_CHECKED_IN' && (
              <Button
                size="xs"
                leftSection={<LogIn size={15} />}
                onClick={() => checkIn.mutate()}
                loading={checkIn.isPending}
                disabled={busy}
              >
                Check in
              </Button>
            )}

            {state === 'WORKING' && (
              <>
                <Button
                  size="xs"
                  variant="light"
                  leftSection={<Coffee size={15} />}
                  onClick={() => startBreak.mutate()}
                  loading={startBreak.isPending}
                  disabled={busy}
                >
                  Start break
                </Button>
                <Button
                  size="xs"
                  color="dark"
                  leftSection={<LogOut size={15} />}
                  onClick={() => checkOut.mutate()}
                  loading={checkOut.isPending}
                  disabled={busy}
                >
                  Check out
                </Button>
              </>
            )}

            {state === 'ON_BREAK' && (
              <>
                <Button
                  size="xs"
                  leftSection={<Coffee size={15} />}
                  onClick={() => endBreak.mutate()}
                  loading={endBreak.isPending}
                  disabled={busy}
                >
                  End break
                </Button>
                <Button
                  size="xs"
                  variant="subtle"
                  color="dark"
                  leftSection={<LogOut size={15} />}
                  onClick={() => checkOut.mutate()}
                  loading={checkOut.isPending}
                  disabled={busy}
                >
                  Check out
                </Button>
              </>
            )}

            {state === 'COMPLETED' && (
              <Text size="sm" c="dimmed">
                Closed for today
              </Text>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
