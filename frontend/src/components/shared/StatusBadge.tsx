import { Badge } from '@mantine/core'

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: 'green',
  INACTIVE: 'red',
  ONBOARDING: 'blue',
  TERMINATED: 'red',
  PENDING: 'yellow',
  APPROVED: 'green',
  REJECTED: 'red',
  WITHDRAWN: 'gray',
  CANCELLED: 'gray',
  DRAFT: 'gray',
  OPEN: 'blue',
  CLOSED: 'gray',
  PROCESSING: 'yellow',
  CALCULATED: 'green',
  EARNING: 'green',
  DEDUCTION: 'orange',
  PRESENT: 'green',
  LATE: 'orange',
  ABSENT: 'red',
  AVAILABLE: 'green',
  ASSIGNED: 'blue',
  ARCHIVED: 'gray',
  RETURNED: 'gray',
  MAINTENANCE: 'orange',
}

interface StatusBadgeProps {
  status: string
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const color = STATUS_COLORS[status] ?? 'gray'
  return (
    <Badge color={color} variant="light" radius="sm" tt="capitalize" fw={600}>
      {status.replaceAll('_', ' ').toLowerCase()}
    </Badge>
  )
}
