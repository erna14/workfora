import { Button, Checkbox, Text, TextInput } from '@mantine/core'
import { useState } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { canSeeNavItem, ORGANIZATION_ATTENDANCE_ROLES } from '@/app/layouts/navConfig'
import { PageHeader } from '@/components/ui/PageHeader'
import { QueryState } from '@/components/ui/QueryState'
import { useAdminAttendanceQuery, useAttendanceOverviewQuery } from '@/features/attendance/hooks'
import classes from './OrganizationAttendancePage.module.css'
import { TodayStrip } from '../components/TodayStrip'
import { clock, dayParts, flags, hoursLabel, initials, statusClass, statusText } from '../structure'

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
