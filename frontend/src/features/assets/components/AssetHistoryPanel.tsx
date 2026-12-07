import { Button } from '@mantine/core'
import { Archive, History, Pencil, Plus, RefreshCw, UserRound } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { formatDateTime } from '@/utils/format'
import {
  formatHistorySince,
  formatHistoryTime,
  groupHistoryByDay,
  historyChangeValues,
  historyHeldBadge,
  historySubtitle,
  historyTitle,
} from '../structure'
import type { Asset, AssetHistory, AssetHistoryEvent } from '../types'
import classes from './AssetHistoryPanel.module.css'

interface AssetHistoryPanelProps {
  asset: Asset
  history?: AssetHistory
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
  }
}

function eventBulletClass(type: string): string {
  if (type === 'ASSIGNED') return classes.bulletAssigned
  if (type === 'RETURNED') return classes.bulletReturned
  if (type === 'UPDATED') return classes.bulletUpdated
  if (type === 'CREATED') return classes.bulletCreated
  if (type === 'ARCHIVED') return classes.bulletArchived
  return ''
}

function eventIcon(type: string): ReactNode {
  if (type === 'CREATED') return <Plus size={14} />
  if (type === 'UPDATED') return <Pencil size={14} />
  if (type === 'ARCHIVED') return <Archive size={14} />
  if (type === 'ASSIGNED') return <UserRound size={14} />
  if (type === 'RETURNED') return <RefreshCw size={14} />
  return <History size={14} />
}

function EventRow({ event }: { event: AssetHistoryEvent }) {
  const change = historyChangeValues(event)
  const subtitle = historySubtitle(event)
  const held = historyHeldBadge(event)

  return (
    <li className={classes.event}>
      <span className={`${classes.bullet} ${eventBulletClass(event.type)}`} aria-hidden>
        {eventIcon(event.type)}
      </span>
      <div className={classes.eventMain}>
        <p className={classes.eventTitle}>{historyTitle(event)}</p>
        {change ? (
          <div className={classes.changeRow}>
            <span className={classes.changeValue}>{change.previous}</span>
            <span className={classes.changeArrow}>→</span>
            <span className={classes.changeValue}>{change.next}</span>
          </div>
        ) : subtitle ? (
          <p className={classes.eventDetail}>{subtitle}</p>
        ) : null}
        {held ? (
          <div className={classes.eventMeta}>
            <span className={classes.heldBadge}>{held}</span>
          </div>
        ) : null}
        {event.notes && (event.type === 'ASSIGNED' || event.type === 'RETURNED') ? (
          <p className={classes.eventDetail}>Note: {event.notes}</p>
        ) : null}
      </div>
      <p className={classes.eventTime}>{formatHistoryTime(event.occurredAt)}</p>
    </li>
  )
}

export function AssetHistoryPanel({ asset, history, isLoading, isError, onRetry }: AssetHistoryPanelProps) {
  const current = history?.currentAssignment ?? asset.currentAssignment
  const dayGroups = useMemo(() => groupHistoryByDay(history?.events ?? []), [history?.events])

  return (
    <div className={classes.root}>
      <section className={classes.currentCard} aria-label="Current assignment">
        {current ? (
          <>
            <UserAvatar id={current.employeeId} {...splitName(current.fullName)} size={40} />
            <div className={classes.currentBody}>
              <p className={classes.currentText}>
                Currently assigned to{' '}
                <span className={classes.currentName}>{current.fullName}</span>
                {current.employeeNumber ? ` — ${current.employeeNumber}` : ''}
              </p>
            </div>
            <p className={classes.currentSince}>{formatHistorySince(current.assignedAt)}</p>
          </>
        ) : (
          <p className={classes.empty}>
            {asset.status === 'ASSIGNED' ? 'Assignment details unavailable' : 'Not currently assigned'}
          </p>
        )}
      </section>

      {isLoading ? <p className={classes.statusNote}>Loading history…</p> : null}

      {isError ? (
        <div className={classes.errorRow}>
          <p className={classes.statusNote}>History could not be loaded.</p>
          <Button variant="default" size="xs" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : null}

      {!isLoading && !isError && history && history.events.length === 0 ? (
        <p className={classes.empty}>No history yet.</p>
      ) : null}

      {dayGroups.map((group) => (
        <section key={group.key} className={classes.dayGroup} aria-label={group.label}>
          <h3 className={classes.dayLabel}>{group.label}</h3>
          <div className={classes.dayCard}>
            <ul className={classes.timeline}>
              {group.events.map((event, index) => (
                <EventRow key={`${event.type}-${event.occurredAt}-${event.field ?? ''}-${index}`} event={event} />
              ))}
            </ul>
          </div>
        </section>
      ))}

      {asset.archivedAt ? (
        <div className={classes.archivedNote}>
          <StatusBadge status="ARCHIVED" />
          <p className={classes.statusNote}>Archived {formatDateTime(asset.archivedAt)}</p>
        </div>
      ) : null}
    </div>
  )
}
