import { Button, SimpleGrid, Text } from '@mantine/core'
import { Building2, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../app/providers/AuthProvider'
import { AppDrawer } from '../../components/ui/AppDrawer'
import { PageHeader } from '../../components/ui/PageHeader'
import { QueryState } from '../../components/ui/QueryState'
import { formatDateTime } from '../../utils/format'
import { OrganizationForm } from './OrganizationForm'
import { useCurrentOrganizationQuery, useUpdateOrganizationMutation } from './hooks'
import type { OrganizationFormValues } from './schemas'
import { formatWorkHours, formatWorkingDays } from './structure'
import classes from './OrganizationPage.module.css'

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className={classes.field}>
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      <Text mt={4} fw={600}>
        {value?.trim() ? value : '—'}
      </Text>
    </div>
  )
}

export default function OrganizationPage() {
  const { hasPermission } = useAuth()
  const canConfigure = hasPermission('org:configure')
  const [editing, setEditing] = useState(false)
  const query = useCurrentOrganizationQuery()
  const updateMutation = useUpdateOrganizationMutation()
  const organization = query.data

  return (
    <div>
      <PageHeader
        title="Organization"
        description="Company profile, contact details, and working-time defaults."
        actions={
          canConfigure && organization ? (
            <Button leftSection={<Pencil size={15} />} onClick={() => setEditing(true)}>
              Edit organization
            </Button>
          ) : null
        }
      />

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={!query.isLoading && !organization}
        emptyTitle="Organization not found"
        emptyDescription="Your account is not linked to an organization."
      >
        {organization ? (
          <div className={classes.layout}>
            <section className={classes.hero} aria-label="Organization summary">
              <div className={classes.heroIcon} aria-hidden>
                <Building2 size={22} />
              </div>
              <div className={classes.heroBody}>
                <h1 className={classes.heroTitle}>{organization.name}</h1>
                <p className={classes.heroMeta}>
                  {organization.legalName || 'No legal name set'}
                  {organization.slug ? ` · ${organization.slug}` : ''}
                </p>
              </div>
            </section>

            <section className={classes.card}>
              <div className={classes.cardHead}>
                <h2 className={classes.cardTitle}>Company profile</h2>
              </div>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
                <Detail label="Company email" value={organization.companyEmail} />
                <Detail label="Phone" value={organization.phone} />
                <Detail label="Website" value={organization.website} />
                <Detail label="Industry" value={organization.industry} />
                <Detail label="Company size" value={organization.companySize} />
                <Detail label="Country" value={organization.country} />
              </SimpleGrid>
            </section>

            <section className={classes.card}>
              <div className={classes.cardHead}>
                <h2 className={classes.cardTitle}>Defaults</h2>
              </div>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="lg">
                <Detail label="Timezone" value={organization.timezone} />
                <Detail label="Currency" value={organization.defaultCurrency} />
                <Detail label="Working days" value={formatWorkingDays(organization.workingDays)} />
                <Detail label="Work hours" value={formatWorkHours(organization)} />
                <Detail label="Created" value={formatDateTime(organization.createdAt)} />
                <Detail label="Updated" value={formatDateTime(organization.updatedAt)} />
              </SimpleGrid>
            </section>
          </div>
        ) : null}
      </QueryState>

      <AppDrawer opened={editing} onClose={() => setEditing(false)} title="Edit organization" size={720}>
        {editing && organization ? (
          <OrganizationForm
            organization={organization}
            onCancel={() => setEditing(false)}
            onSubmit={async (values: OrganizationFormValues) => {
              await updateMutation.mutateAsync({
                name: values.name,
                legalName: values.legalName || null,
                companyEmail: values.companyEmail || null,
                industry: values.industry || null,
                companySize: values.companySize || null,
                country: values.country || null,
                timezone: values.timezone,
                website: values.website || null,
                phone: values.phone || null,
                defaultCurrency: values.defaultCurrency,
                workingDays: values.workingDays,
                workStartTime: values.workStartTime,
                workEndTime: values.workEndTime,
              })
              setEditing(false)
            }}
          />
        ) : null}
      </AppDrawer>
    </div>
  )
}
