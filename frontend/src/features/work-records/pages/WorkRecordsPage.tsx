import { Text } from '@mantine/core'
import { useAuth } from '@/app/providers/AuthProvider'
import { canSeeNavItem, ORGANIZATION_ATTENDANCE_ROLES } from '@/app/layouts/navConfig'
import { PageHeader } from '@/components/ui/PageHeader'
import { OrganizationMonthBoard } from '../components/OrganizationMonthBoard'
import classes from './WorkRecordsPage.module.css'

export default function WorkRecordsPage() {
  const { hasPermission, hasRole } = useAuth()
  const canView = canSeeNavItem(
    { permissions: ['attendance:read'], roles: [...ORGANIZATION_ATTENDANCE_ROLES] },
    hasPermission,
    hasRole,
  )

  if (!canView) {
    return (
      <>
        <PageHeader title="Work records" description="Monthly attendance across the organization." />
        <Text size="sm" c="dimmed">
          You do not have permission to view work records.
        </Text>
      </>
    )
  }

  return (
    <div className={`${classes.page} ${classes.pageWide}`}>
      <OrganizationMonthBoard />
    </div>
  )
}
