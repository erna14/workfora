import { ActionIcon, Button, Group } from '@mantine/core'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { QueryState } from '@/components/ui/QueryState'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { formatDays, formatIsoDate, monthBounds, shiftMonth } from '../dates'
import { useLeaveRequestsQuery, useLeaveSummaryQuery } from '../hooks'
import type { LeaveRequest } from '../types'
import classes from '../pages/LeavePage.module.css'

interface LeaveOverviewProps {
  canApprove: boolean
  onOpen: (request: LeaveRequest) => void
}

export function LeaveOverview({ canApprove, onOpen }: LeaveOverviewProps) {
  const today = new Date()
  const [cursor, setCursor] = useState({ year: today.getFullYear(), monthIndex: today.getMonth() })
  const period = monthBounds(cursor.year, cursor.monthIndex)
  const summary = useLeaveSummaryQuery(period.from, period.to)
  const pending = useLeaveRequestsQuery({ page: 0, size: 5, status: 'PENDING' })
  const data = summary.data

  return (
    <div className={classes.layout}>
      <div className={classes.period}>
        <Group gap="xs">
          <ActionIcon variant="default" aria-label="Previous month" onClick={() => setCursor((current) => shiftMonth(current.year, current.monthIndex, -1))}>
            <ChevronLeft size={16} />
          </ActionIcon>
          <ActionIcon variant="default" aria-label="Next month" onClick={() => setCursor((current) => shiftMonth(current.year, current.monthIndex, 1))}>
            <ChevronRight size={16} />
          </ActionIcon>
        </Group>
        <Button variant="subtle" onClick={() => setCursor({ year: today.getFullYear(), monthIndex: today.getMonth() })}>
          {period.label}
        </Button>
      </div>
      <QueryState
        isLoading={summary.isLoading}
        isError={summary.isError}
        error={summary.error}
        onRetry={() => void summary.refetch()}
      >
        <div className={classes.statsCard}>
          <div className={classes.stat}>
            <p className={classes.statLabel}>On leave today</p>
            <p className={classes.statValue}>{data?.onLeaveNow ?? 0}</p>
            <p className={classes.statHint}>Approved leave covering today</p>
          </div>
          <div className={classes.stat}>
            <p className={classes.statLabel}>Pending</p>
            <p className={classes.statValue}>{data?.pendingRequests ?? 0}</p>
            <p className={classes.statHint}>{canApprove ? 'Waiting for review' : 'Your open requests'}</p>
          </div>
          <div className={classes.stat}>
            <p className={classes.statLabel}>Approved this month</p>
            <p className={classes.statValue}>{data?.approvedInPeriod ?? 0}</p>
            <p className={classes.statHint}>
              {formatIsoDate(data?.periodStart)} – {formatIsoDate(data?.periodEnd)}
            </p>
          </div>
          <div className={classes.stat}>
            <p className={classes.statLabel}>Utilization</p>
            <p className={classes.statValue}>{data?.utilizationPercent == null ? '—' : `${data.utilizationPercent}%`}</p>
            <p className={classes.statHint}>
              {data?.utilizationYear ? `Used ÷ entitled for ${data.utilizationYear}` : 'Capped balances only'}
            </p>
          </div>
        </div>
        <div className={classes.columns}>
          <section className={classes.card}>
            <h2 className={classes.cardTitle}>{canApprove ? 'Needs review' : 'Your pending requests'}</h2>
            <p className={classes.cardHint}>Pending requests in your access scope.</p>
            <QueryState
              isLoading={pending.isLoading}
              isError={pending.isError}
              error={pending.error}
              onRetry={() => void pending.refetch()}
              isEmpty={!pending.isLoading && (pending.data?.data.length ?? 0) === 0}
              emptyTitle="No pending requests"
              emptyDescription="New requests will show up here."
            >
              {(pending.data?.data ?? []).map((request) => (
                <button key={request.id} type="button" className={classes.rowButton} onClick={() => onOpen(request)}>
                  <span>
                    <p className={classes.rowTitle}>{request.employeeName ?? 'Employee'}</p>
                    <p className={classes.rowMeta}>
                      {request.leaveTypeName ?? 'Leave'} · {formatIsoDate(request.startDate)} – {formatIsoDate(request.endDate)}
                    </p>
                  </span>
                  <StatusBadge status={request.status} />
                </button>
              ))}
            </QueryState>
          </section>
          <section className={classes.card}>
            <h2 className={classes.cardTitle}>Upcoming approved leave</h2>
            <p className={classes.cardHint}>Approved leave that has not ended.</p>
            {(data?.upcomingApproved.length ?? 0) === 0 ? (
              <p className={classes.cardHint}>Nothing scheduled.</p>
            ) : (
              data?.upcomingApproved.map((request) => (
                <button key={request.id} type="button" className={classes.rowButton} onClick={() => onOpen(request)}>
                  <span>
                    <p className={classes.rowTitle}>{request.employeeName ?? 'Employee'}</p>
                    <p className={classes.rowMeta}>
                      {formatIsoDate(request.startDate)} – {formatIsoDate(request.endDate)} · {formatDays(request.days)} days
                    </p>
                  </span>
                  <StatusBadge status={request.status} />
                </button>
              ))
            )}
          </section>
        </div>
      </QueryState>
    </div>
  )
}
