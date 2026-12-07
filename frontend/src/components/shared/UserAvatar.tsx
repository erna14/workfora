import { Avatar } from '@mantine/core'
import { initials } from '@/utils/format'
import { avatarColor, avatarSeed } from '@/utils/avatarColor'

interface UserAvatarProps {
  id?: string | null
  firstName?: string | null
  lastName?: string | null
  name?: string | null
  email?: string | null
  size?: number | string
}

function splitName(name?: string | null): { firstName: string; lastName: string } {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? []
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
  }
}

export function UserAvatar({ id, firstName, lastName, name, email, size = 32 }: UserAvatarProps) {
  const fromName = !firstName && !lastName ? splitName(name) : null
  const first = firstName ?? fromName?.firstName
  const last = lastName ?? fromName?.lastName
  const label = initials(first, last)
  const fallback = email?.trim().charAt(0).toUpperCase() || '?'
  const color = avatarColor(avatarSeed({ id, firstName: first, lastName: last, name, email }))

  return (
    <Avatar radius="xl" size={size} color={color} variant="filled">
      {label === '?' ? fallback : label}
    </Avatar>
  )
}
