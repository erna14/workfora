import { Button, Checkbox, Text, TextInput } from '@mantine/core'
import { useState } from 'react'
import { useAuth } from '../../app/providers/AuthProvider'
import { canSeeNavItem, ORGANIZATION_ATTENDANCE_ROLES } from '../../app/layouts/navConfig'
import { PageHeader } from '../../components/ui/PageHeader'
import { QueryState } from '../../components/ui/QueryState'
import type { AttendanceOverview, AttendanceRecord } from './types'
import { useAdminAttendanceQuery, useAttendanceOverviewQuery } from './hooks'
import classes from './AttendancePage.module.css'

function parseWorkDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

function formatToday(value?: string): string {
  const date = value ? parseWorkDate(value) : new Date()
  if (!date) return value || '—'
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(date)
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

function initials(name: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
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

function TodayStrip({
  overview,
  isLoading,
  isError,
  onRetry,
}: {
  overview?: AttendanceOverview
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}) {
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

export default function OrganizationAttendancePage() {
  const { hasPermission, hasRole } = useAuth()
  const canView = canSeeNavItem(
    { permissions: ['attendance:read'], roles: [...ORGANIZATION_ATTENDANCE_ROLES] },
    hasPermission,
    hasRole,
  )
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(0)
  const [missingCheckout, setMissingCheckout] = useState(false)
  const [lateOnly, setLateOnly] = useState(false)

  const overviewQuery = useAttendanceOverviewQuery(undefined, canView)
  const recordsQuery = useAdminAttendanceQuery(
    {
      page,
      size: 15,
      sort: 'workDate,desc',
      from: from || undefined,
      to: to || undefined,
      missingCheckout: missingCheckout || undefined,
      lateOnly: lateOnly || undefined,
    },
    canView,
  )

  if (!canView) {
    return (
      <>
        <PageHeader
          title="Organization attendance"
          description="Attendance for people in your organization."
        />
        <Text size="sm" c="dimmed">
          You do not have permission to view organization attendance.
        </Text>
      </>
    )
  }

  const rows = recordsQuery.data?.data ?? []

  return (
    <div className={classes.page}>
      <PageHeader
        title="Organization attendance"
        description="Monitor check-ins, breaks, and working time across the organization."
      />
      <TodayStrip
        overview={overviewQuery.data}
        isLoading={overviewQuery.isLoading}
        isError={overviewQuery.isError}
        onRetry={() => void overviewQuery.refetch()}
      />
      <section className={classes.history} aria-label="Organization records">
        <div className={classes.historyHead}>
          <div>
            <h2 className={classes.historyTitle}>Records</h2>
            <p className={classes.historyHint}>Newest sessions first.</p>
          </div>
          <div className={classes.filters}>
            <TextInput
              type="date"
              aria-label="From"
              size="xs"
              value={from}
              onChange={(event) => {
                setFrom(event.currentTarget.value)
                setPage(0)
              }}
              w={138}
            />
            <TextInput
              type="date"
              aria-label="To"
              size="xs"
              value={to}
              onChange={(event) => {
                setTo(event.currentTarget.value)
                setPage(0)
              }}
              w={138}
            />
            <Checkbox
              label="Missing check-out"
              size="xs"
              checked={missingCheckout}
              onChange={(event) => {
                setMissingCheckout(event.currentTarget.checked)
                setPage(0)
              }}
            />
            <Checkbox
              label="Late only"
              size="xs"
              checked={lateOnly}
              onChange={(event) => {
                setLateOnly(event.currentTarget.checked)
                setPage(0)
              }}
            />
          </div>
        </div>

        <QueryState
          isLoading={recordsQuery.isLoading}
          isError={recordsQuery.isError}
          error={recordsQuery.error}
          onRetry={() => void recordsQuery.refetch()}
          isEmpty={!recordsQuery.isLoading && !recordsQuery.isError && rows.length === 0}
          emptyTitle="No sessions in this range"
          emptyDescription="Adjust the dates or filters."
        >
          <ul className={classes.dayList}>
            {rows.map((record) => {
              const day = dayParts(record.workDate)
              const notes = flags(record)
              const name = record.employeeName || 'Unknown'
              return (
                <li key={record.id} className={classes.orgRow}>
                  <div className={classes.person}>
                    <span className={classes.avatar} aria-hidden>
                      {initials(record.employeeName)}
                    </span>
                    <span className={classes.personName}>{name}</span>
                  </div>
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
                    <span className={`${classes.pill} ${statusClass(record)}`}>{statusText(record)}</span>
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
            {recordsQuery.data?.meta.totalElements != null
              ? `${recordsQuery.data.meta.totalElements} session${recordsQuery.data.meta.totalElements === 1 ? '' : 's'}`
              : null}
          </Text>
          <div className={classes.pageButtons}>
            <Button
              variant="default"
              size="xs"
              disabled={page <= 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="default"
              size="xs"
              disabled={
                recordsQuery.data?.meta.totalPages == null || page + 1 >= recordsQuery.data.meta.totalPages
              }
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
