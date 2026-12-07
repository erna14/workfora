import type { ReactNode } from 'react'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { UserAvatar } from '@/components/shared/UserAvatar'
import type { EmployeeListItem } from '@/features/employees/types'
import type { AttendanceRecord } from '@/features/attendance/types'
import {
  attendanceFlags,
  clock,
  durationOrZero,
  statusName,
  type CellKind,
} from '../workRecordsClassification'
import classes from './DayDetailDrawer.module.css'

interface LeaveSpan {
  employeeId: string
  startDate: string
  endDate: string
  status: string
}

interface DayDetailDrawerProps {
  opened: boolean
  employee: EmployeeListItem | null
  day: string | null
  kind: CellKind | null
  record?: AttendanceRecord
  holidayName?: string
  holidayDescription?: string | null
  leaveSpans: LeaveSpan[]
  canManageHolidays: boolean
  onClose: () => void
  onEditHoliday?: () => void
}

function formatLongDay(day: string): string {
  const date = new Date(`${day}T12:00:00`)
  if (Number.isNaN(date.getTime())) return day
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function statusTone(kind: CellKind): string {
  switch (kind) {
    case 'present':
    case 'live':
      return classes.statusPresent
    case 'half':
    case 'incomplete':
      return classes.statusWarning
    case 'absent':
      return classes.statusDanger
    case 'leave':
    case 'leave-present':
    case 'holiday':
      return classes.statusInfo
    default:
      return ''
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={classes.section}>
      <h3 className={classes.sectionTitle}>{title}</h3>
      {children}
    </section>
  )
}

function Metric({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={classes.metric}>
      <p className={classes.metricLabel}>{label}</p>
      <p className={`${classes.metricValue} ${muted ? classes.metricMuted : ''}`}>{value}</p>
    </div>
  )
}

export function DayDetailDrawer({
  opened,
  employee,
  day,
  kind,
  record,
  holidayName,
  holidayDescription,
  leaveSpans,
  canManageHolidays,
  onClose,
  onEditHoliday,
}: DayDetailDrawerProps) {
  const flags = attendanceFlags(record)
  const checkIn = clock(record?.checkInAt)
  const checkOut = clock(record?.checkOutAt)
  const breaks = record?.breaks ?? []

  const title =
    employee && day && kind ? (
      <div className={classes.header}>
        <UserAvatar
          id={employee.id}
          firstName={employee.firstName}
          lastName={employee.lastName}
          size={40}
        />
        <div className={classes.identity}>
          <p className={classes.name}>
            {employee.firstName} {employee.lastName}
          </p>
          <p className={classes.date}>{formatLongDay(day)}</p>
        </div>
        <span className={`${classes.statusPill} ${statusTone(kind)}`}>
          <span className={classes.statusDot} aria-hidden />
          {statusName(kind) || 'No status'}
        </span>
      </div>
    ) : (
      'Day details'
    )

  return (
    <AppDrawer opened={opened} onClose={onClose} title={title} size={480}>
      {employee && day && kind ? (
        <div className={classes.body}>
          {kind === 'holiday' ? (
            <Section title="Holiday">
              <div className={classes.metric}>
                <p className={classes.metricValue}>{holidayName || 'Holiday'}</p>
                {holidayDescription ? <p className={classes.note}>{holidayDescription}</p> : null}
                {canManageHolidays && onEditHoliday ? (
                  <button type="button" className={classes.link} onClick={onEditHoliday}>
                    Edit holiday
                  </button>
                ) : null}
              </div>
            </Section>
          ) : null}

          {(kind === 'leave' || kind === 'leave-present') && leaveSpans.length > 0 ? (
            <Section title="Leave">
              <div className={classes.list}>
                {leaveSpans.map((leave, index) => (
                  <div key={`${leave.startDate}-${index}`} className={classes.metric}>
                    <p className={classes.metricLabel}>Approved leave</p>
                    <p className={classes.metricValue}>
                      {leave.startDate} → {leave.endDate}
                    </p>
                  </div>
                ))}
              </div>
            </Section>
          ) : null}

          <Section title="Attendance">
            <div className={`${classes.metrics} ${classes.metricsTwo}`}>
              <Metric label="Check-in" value={checkIn || '—'} muted={!checkIn} />
              <Metric
                label="Check-out"
                value={checkOut || (checkIn ? 'Not yet' : '—')}
                muted={!checkOut}
              />
            </div>
          </Section>

          <Section title="Hours">
            <div className={`${classes.metrics} ${classes.metricsThree}`}>
              <Metric label="Gross" value={durationOrZero(record?.grossWorkSeconds)} />
              <Metric label="Break" value={durationOrZero(record?.totalBreakSeconds)} />
              <Metric label="Net" value={durationOrZero(record?.netWorkSeconds)} />
            </div>
          </Section>

          <Section title="Breaks">
            {breaks.length === 0 ? (
              <p className={classes.note}>No breaks recorded for this day.</p>
            ) : (
              <div className={classes.list}>
                {breaks.map((item) => {
                  const ongoing = !item.endedAt
                  return (
                    <div key={item.id} className={classes.breakCard}>
                      <div className={classes.breakMain}>
                        <span className={classes.breakDot} aria-hidden />
                        <div>
                          <p className={classes.breakRange}>
                            {clock(item.startedAt) || '—'} → {clock(item.endedAt) || 'ongoing'}
                          </p>
                          <p
                            className={`${classes.breakState} ${ongoing ? classes.breakOngoing : ''}`}
                          >
                            {ongoing ? 'In progress' : 'Completed'}
                          </p>
                        </div>
                      </div>
                      <p className={classes.breakDuration}>{durationOrZero(item.durationSeconds)}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </Section>

          {flags.length > 0 ? (
            <Section title="Flags">
              <div className={classes.flags}>
                {flags.map((flag) => (
                  <span key={flag} className={classes.flag}>
                    {flag}
                  </span>
                ))}
              </div>
            </Section>
          ) : null}
        </div>
      ) : null}
    </AppDrawer>
  )
}
