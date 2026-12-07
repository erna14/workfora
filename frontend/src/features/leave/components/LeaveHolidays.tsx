import { Button } from '@mantine/core'
import { Link } from 'react-router'
import { QueryState } from '@/components/ui/QueryState'
import { useHolidaysQuery, useLeaveAccess } from '../hooks'
import classes from '../pages/LeavePage.module.css'

function holidayParts(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  const date = new Date(year, (month ?? 1) - 1, day ?? 1)
  return {
    month: new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date).toUpperCase(),
    day: String(day ?? 1),
    full: new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date),
  }
}

export function LeaveHolidays() {
  const { canOpenWorkRecords } = useLeaveAccess()
  const query = useHolidaysQuery()
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = (query.data ?? [])
    .filter((holiday) => holiday.holidayDate >= today)
    .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate))

  return (
    <section className={classes.holidayCard}>
      <div className={classes.holidayHead}>
        <div>
          <h2 className={classes.cardTitle}>Upcoming holidays</h2>
          <p className={classes.holidayHint}>
            Used by attendance and work records. They are not removed from leave day counts.
          </p>
        </div>
        {canOpenWorkRecords ? (
          <Button component={Link} to="/work-records" variant="default" className={classes.holidayAction}>
            Manage in Work records
          </Button>
        ) : null}
      </div>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={!query.isLoading && !query.isError && upcoming.length === 0}
        emptyTitle="No upcoming holidays"
        emptyDescription="Holidays already on the calendar will appear here."
      >
        <ul className={classes.holidayList}>
          {upcoming.map((holiday) => {
            const parts = holidayParts(holiday.holidayDate)
            return (
              <li key={holiday.id} className={classes.holidayRow}>
                <div className={classes.holidayDateTile} aria-hidden>
                  <span className={classes.holidayDateMonth}>{parts.month}</span>
                  <span className={classes.holidayDateDay}>{parts.day}</span>
                </div>
                <div className={classes.holidayBody}>
                  <p className={classes.holidayName}>{holiday.name}</p>
                  <p className={classes.holidayMeta}>{holiday.description?.trim() || 'Organization holiday'}</p>
                </div>
                <p className={classes.holidayFullDate}>{parts.full}</p>
              </li>
            )
          })}
        </ul>
      </QueryState>
    </section>
  )
}
