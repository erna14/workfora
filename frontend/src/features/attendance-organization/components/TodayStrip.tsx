import { Button, Text } from '@mantine/core'
import type { AttendanceOverview } from '@/features/attendance/types'
import classes from '../pages/OrganizationAttendancePage.module.css'
import { formatToday } from '../structure'

interface TodayStripProps {
  overview?: AttendanceOverview
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

export function TodayStrip({ overview, isLoading, isError, onRetry }: TodayStripProps) {
  const stats = [
    { label: 'Working', value: overview?.workingCount ?? 0, dot: classes.dotWorking },
    { label: 'On break', value: overview?.onBreakCount ?? 0, dot: classes.dotBreak },
    { label: 'Completed', value: overview?.completedCount ?? 0, dot: classes.dotDone },
    { label: 'Late', value: overview?.lateCount ?? 0, dot: classes.dotLate },
    { label: 'Missing out', value: overview?.missingCheckoutCount ?? 0, dot: classes.dotMissing },
  ]

  return (
    <section className={classes.todayStrip} aria-label="Today across the organization">
      <div className={classes.todayLead}>
        <p className={classes.todayEyebrow}>Today</p>
        <p className={classes.todayDate}>{formatToday(overview?.date)}</p>
      </div>
      {isLoading ? (
        <Text size="sm" c="dimmed">
          Loading today’s counts…
        </Text>
      ) : isError ? (
        <div className={classes.filters}>
          <Text size="sm" c="dimmed">
            Today’s counts didn’t load.
          </Text>
          <Button variant="default" size="xs" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : (
        <div className={classes.todayStats}>
          {stats.map((stat) => (
            <div key={stat.label} className={classes.todayStat}>
              <p className={classes.todayStatLabel}>
                <span className={`${classes.todayDot} ${stat.dot}`} aria-hidden />
                {stat.label}
              </p>
              <p className={classes.todayStatValue}>{stat.value}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
