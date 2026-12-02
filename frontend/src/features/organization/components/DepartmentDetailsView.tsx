import { Button } from '@mantine/core'
import { Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { StatusBadge } from '@/components/shared/StatusBadge'
import { formatDateTime } from '@/utils/format'
import type { Department } from '../types'
import classes from './DepartmentDetailsView.module.css'

function departmentInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'DP'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

function displayValue(value?: string | null): string {
  const trimmed = value?.trim()
  return trimmed ? trimmed : '—'
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={classes.section}>
      <h3 className={classes.sectionTitle}>{title}</h3>
      {children}
    </section>
  )
}

function DetailItem({
  label,
  children,
  muted,
}: {
  label: string
  children: ReactNode
  muted?: boolean
}) {
  return (
    <div className={classes.detailItem}>
      <dt className={classes.detailLabel}>{label}</dt>
      <dd className={`${classes.detailValue} ${muted ? classes.detailMuted : ''}`}>{children}</dd>
    </div>
  )
}

interface DepartmentDetailsViewProps {
  department: Department
  canUpdate: boolean
  onEdit: () => void
}

export function DepartmentDetailsView({ department, canUpdate, onEdit }: DepartmentDetailsViewProps) {
  const description = department.description?.trim()

  return (
    <div className={classes.root}>
      <section className={classes.overview} aria-label="Department overview">
        <div className={classes.overviewMain}>
          <div className={classes.mark} aria-hidden>
            {departmentInitials(department.name)}
          </div>
          <div className={classes.overviewBody}>
            <p className={classes.eyebrow}>Department</p>
            <h2 className={classes.title}>{department.name}</h2>
            <p className={classes.code}>{department.code}</p>
          </div>
        </div>
        <StatusBadge status={department.status} />
      </section>

      <Section title="Workforce">
        <div className={classes.metrics}>
          <div className={classes.metric}>
            <p className={classes.metricLabel}>Employees</p>
            <p className={classes.metricValue}>{department.employeeCount}</p>
          </div>
          <div className={classes.metric}>
            <p className={classes.metricLabel}>Positions</p>
            <p className={classes.metricValue}>{department.positionCount}</p>
          </div>
        </div>
      </Section>

      <Section title="Details">
        <dl className={classes.detailGrid}>
          <DetailItem label="Department head" muted={!department.managerName}>
            {displayValue(department.managerName)}
          </DetailItem>
          <DetailItem label="Description" muted={!description}>
            {description ? (
              <p className={classes.description}>{description}</p>
            ) : (
              <span className={classes.descriptionEmpty}>No description provided</span>
            )}
          </DetailItem>
        </dl>
      </Section>

      <section className={classes.record} aria-label="Record information">
        <h3 className={classes.recordTitle}>Record information</h3>
        <dl className={classes.recordGrid}>
          <DetailItem label="Created">{formatDateTime(department.createdAt)}</DetailItem>
          <DetailItem label="Last updated">{formatDateTime(department.updatedAt)}</DetailItem>
        </dl>
      </section>

      {canUpdate ? (
        <div className={classes.actions}>
          <Button leftSection={<Pencil size={15} />} onClick={onEdit}>
            Edit department
          </Button>
        </div>
      ) : null}
    </div>
  )
}
