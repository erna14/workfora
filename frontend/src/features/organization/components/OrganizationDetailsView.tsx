import { Button } from '@mantine/core'
import { Pencil } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { formatDateTime } from '@/utils/format'
import { COUNTRY_OPTIONS, WEEKDAY_OPTIONS } from '../structure'
import type { Organization } from '../types'
import classes from '../pages/OrganizationPage.module.css'

function orgInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'OR'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

function countryLabel(code?: string | null): string {
  if (!code) return '—'
  return COUNTRY_OPTIONS.find((item) => item.value === code)?.label ?? code
}

function displayValue(value?: string | null): string {
  const trimmed = value?.trim()
  return trimmed ? trimmed : '—'
}

function formatTime(value?: string | null): string {
  return value?.slice(0, 5) || '—'
}

function websiteHref(value?: string | null): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

function DetailItem({
  label,
  value,
  href,
}: {
  label: string
  value: string
  href?: string | null
}) {
  return (
    <div className={classes.detailItem}>
      <dt className={classes.detailLabel}>{label}</dt>
      <dd className={classes.detailValue}>
        {href && value !== '—' ? (
          <a className={classes.detailLink} href={href} target="_blank" rel="noreferrer">
            {value}
          </a>
        ) : (
          value
        )}
      </dd>
    </div>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className={classes.section}>
      <header className={classes.sectionHead}>
        <h2 className={classes.sectionTitle}>{title}</h2>
        {description ? <p className={classes.sectionDescription}>{description}</p> : null}
      </header>
      {children}
    </section>
  )
}

interface OrganizationDetailsViewProps {
  organization: Organization
  canConfigure: boolean
  onEdit: () => void
}

export function OrganizationDetailsView({
  organization,
  canConfigure,
  onEdit,
}: OrganizationDetailsViewProps) {
  const activeDays = useMemo(
    () => new Set((organization.workingDays ?? []).map((day) => day.toUpperCase())),
    [organization.workingDays],
  )

  const site = websiteHref(organization.website)
  const legalName = organization.legalName?.trim()
  const showLegalUnderTitle = Boolean(legalName && legalName !== organization.name.trim())

  return (
    <div className={classes.layout}>
      <section className={classes.overview} aria-label="Organization overview">
        <div className={classes.overviewMain}>
          <div className={classes.mark} aria-hidden>
            {orgInitials(organization.name)}
          </div>
          <div className={classes.overviewBody}>
            <p className={classes.overviewEyebrow}>Organization overview</p>
            <h1 className={classes.title}>{organization.name}</h1>
            {showLegalUnderTitle ? <p className={classes.legal}>{legalName}</p> : null}
          </div>
        </div>
        {canConfigure ? (
          <Button leftSection={<Pencil size={15} />} onClick={onEdit}>
            Edit organization
          </Button>
        ) : null}
      </section>

      <Section
        title="Company information"
        description="Legal identity and primary contact details for this workspace."
      >
        <dl className={classes.detailGrid}>
          <DetailItem label="Legal name" value={displayValue(organization.legalName)} />
          <DetailItem label="Industry" value={displayValue(organization.industry)} />
          <DetailItem label="Company size" value={displayValue(organization.companySize)} />
          <DetailItem
            label="Company email"
            value={displayValue(organization.companyEmail)}
            href={organization.companyEmail ? `mailto:${organization.companyEmail}` : null}
          />
          <DetailItem
            label="Phone"
            value={displayValue(organization.phone)}
            href={organization.phone ? `tel:${organization.phone}` : null}
          />
          <DetailItem
            label="Website"
            value={displayValue(organization.website)}
            href={site}
          />
        </dl>
      </Section>

      <Section
        title="Regional settings"
        description="Defaults used for localization, payroll context, and scheduling."
      >
        <dl className={`${classes.detailGrid} ${classes.detailGridThree}`}>
          <DetailItem label="Country" value={countryLabel(organization.country)} />
          <DetailItem label="Timezone" value={displayValue(organization.timezone)} />
          <DetailItem label="Default currency" value={displayValue(organization.defaultCurrency)} />
        </dl>
      </Section>

      <Section
        title="Working schedule"
        description="Standard work week applied across attendance and leave workflows."
      >
        <div className={classes.schedule}>
          <div className={classes.scheduleBlock}>
            <h3 className={classes.scheduleLabel}>Working days</h3>
            <div className={classes.dayRow} aria-label="Working days">
              {WEEKDAY_OPTIONS.map((day) => {
                const active = activeDays.has(day.value)
                return (
                  <span
                    key={day.value}
                    className={`${classes.day} ${active ? classes.dayActive : ''}`}
                    aria-current={active ? 'true' : undefined}
                  >
                    {day.label}
                  </span>
                )
              })}
            </div>
          </div>
          <div className={classes.scheduleBlock}>
            <h3 className={classes.scheduleLabel}>Working hours</h3>
            <dl className={classes.hoursGrid}>
              <DetailItem label="Starts" value={formatTime(organization.workStartTime)} />
              <DetailItem label="Ends" value={formatTime(organization.workEndTime)} />
            </dl>
          </div>
        </div>
      </Section>

      <section className={classes.record} aria-label="Record information">
        <h2 className={classes.recordTitle}>Record information</h2>
        <dl className={classes.recordGrid}>
          <DetailItem label="Workspace slug" value={displayValue(organization.slug)} />
          <DetailItem label="Created" value={formatDateTime(organization.createdAt)} />
          <DetailItem label="Last updated" value={formatDateTime(organization.updatedAt)} />
        </dl>
      </section>
    </div>
  )
}
