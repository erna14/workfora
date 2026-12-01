import { useState } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { AppDrawer } from '@/components/ui/AppDrawer'
import { QueryState } from '@/components/ui/QueryState'
import { OrganizationDetailsView } from '../components/OrganizationDetailsView'
import { OrganizationForm } from '../components/OrganizationForm'
import { useCurrentOrganizationQuery, useUpdateOrganizationMutation } from '../hooks'
import type { OrganizationFormValues } from '../schemas'
import classes from './OrganizationPage.module.css'

export default function OrganizationPage() {
  const { hasPermission } = useAuth()
  const canConfigure = hasPermission('org:configure')
  const [editing, setEditing] = useState(false)
  const query = useCurrentOrganizationQuery()
  const updateMutation = useUpdateOrganizationMutation()
  const organization = query.data

  return (
    <div className={classes.page}>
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
          <>
            <OrganizationDetailsView
              organization={organization}
              canConfigure={canConfigure}
              onEdit={() => setEditing(true)}
            />

            <AppDrawer
              opened={editing}
              onClose={() => setEditing(false)}
              title="Edit organization"
              size={720}
            >
              {editing ? (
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
          </>
        ) : null}
      </QueryState>
    </div>
  )
}
