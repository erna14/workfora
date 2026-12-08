import { BarChart3, CalendarDays, Clock3, LogOut, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { hoursLabel, peopleLabel } from '../structure'
import type { OrganizationAttendanceBoard } from '../hooks'
import classes from '../pages/OrganizationAttendancePage.module.css'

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

interface OrgAttendanceStatGridProps {
  board: OrganizationAttendanceBoard
}

export function OrgAttendanceStatGrid({ board }: OrgAttendanceStatGridProps) {
  const present = board.overviewQuery.data?.presentCount
  const lateToday = board.overviewQuery.data?.lateCount
  const missingToday = board.overviewQuery.data?.missingCheckoutCount
  const loading = board.overviewQuery.isLoading

  return (
    <div className={classes.statGrid}>
      <StatCard
        icon={<Users size={18} />}
        tone={classes.toneGreen}
        label="Present today"
        value={loading ? '—' : String(present ?? 0)}
        hint={peopleLabel(present ?? 0)}
      />
      <StatCard
        icon={<Clock3 size={18} />}
        tone={classes.toneOrange}
        label="Late today"
        value={loading ? '—' : String(lateToday ?? 0)}
        hint={peopleLabel(lateToday ?? 0)}
      />
      <StatCard
        icon={<CalendarDays size={18} />}
        tone={classes.toneViolet}
        label="On leave"
        value={board.onLeaveToday == null ? '—' : String(board.onLeaveToday)}
        hint={peopleLabel(board.onLeaveToday ?? 0)}
      />
      <StatCard
        icon={<LogOut size={18} />}
        tone={classes.toneRed}
        label="Missing check-out"
        value={loading ? '—' : String(missingToday ?? 0)}
        hint={peopleLabel(missingToday ?? 0)}
      />
      <StatCard
        icon={<BarChart3 size={18} />}
        tone={classes.toneBlue}
        label="Total worked hours"
        value={board.figuresReady ? hoursLabel(board.monthHours) : '—'}
        hint="this month"
      />
    </div>
  )
}
