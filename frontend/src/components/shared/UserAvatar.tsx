import { Avatar } from '@mantine/core'
import { initials } from '../../utils/format'

interface UserAvatarProps {
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  size?: number | string
}

export function UserAvatar({ firstName, lastName, email, size = 32 }: UserAvatarProps) {
  const label = initials(firstName, lastName)
  const fallback = email?.trim().charAt(0).toUpperCase() || '?'

  return (
    <Avatar radius="xl" size={size} color="brand" variant="light">
      {label === '?' ? fallback : label}
    </Avatar>
  )
}
