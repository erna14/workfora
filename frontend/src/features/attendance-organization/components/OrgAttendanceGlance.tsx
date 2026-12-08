import { CalendarDays, Clock3, LogOut, TriangleAlert, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { hoursLabel } from '../structure'
import type { OrganizationAttendanceBoard } from '../hooks'
import classes from '../pages/OrganizationAttendancePage.module.css'

function GlanceCard({
  icon,
  tone,
  label,
  value,
  extra,
}: {
  icon: ReactNode
  tone: string
  label: ReactNode
  value: string
  extra?: ReactNode
}) {
  return (
    <article className={classes.glanceCard}>
      <span className={`${classes.glanceIcon} ${tone}`} aria-hidden>
        {icon}
      </span>
      <div>
        <p className={classes.glanceLabel}>{label}</p>
        <p className={classes.glanceValue}>
          {value}
          {extra}
        </p>
      </div>
    </article>
  )
}

interface OrgAttendanceGlanceProps {
  board: OrganizationAttendanceBoard
}

export function OrgAttendanceGlance({ board }: OrgAttendanceGlanceProps) {
  const { glance, figuresReady } = board

  return (
    <section className={classes.glance} aria-label="This month at a glance">
      <h2 className={classes.glanceTitle}>This month at a glance</h2>
      <div className={classes.glanceGrid}>
        <GlanceCard
          icon={<Users size={16} />}
          tone={classes.toneGreen}
          label="Attendance rate"
          value={figuresReady && glance.rate != null ? `${glance.rate.toFixed(1)}%` : '—'}
          extra={
            figuresReady && glance.delta != null ? (
              <span className={glance.delta >= 0 ? classes.deltaUp : classes.deltaDown}>
                {glance.delta > 0 ? '+' : ''}
                {glance.delta.toFixed(1)}%
              </span>
            ) : null
          }
        />
        <GlanceCard
          icon={<Clock3 size={16} />}
          tone={classes.toneOrange}
          label={
            <>
              Average worked hours<span className={classes.keep}> / day</span>
            </>
          }
          value={figuresReady && glance.averageSeconds != null ? hoursLabel(glance.averageSeconds) : '—'}
        />
        <GlanceCard
          icon={<CalendarDays size={16} />}
          tone={classes.toneViolet}
          label="Total working days"
          value={String(glance.workingDayCount)}
        />
        <GlanceCard
          icon={<TriangleAlert size={16} />}
          tone={classes.toneOrange}
          label="Late arrivals"
          value={figuresReady ? String(glance.late) : '—'}
        />
        <GlanceCard
          icon={<LogOut size={16} />}
          tone={classes.toneBlue}
          label="Missing check-outs"
          value={figuresReady ? String(glance.missing) : '—'}
        />
      </div>
    </section>
  )
}
