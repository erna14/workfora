export const AVATAR_COLORS = [
  'blue',
  'teal',
  'violet',
  'orange',
  'cyan',
  'grape',
  'indigo',
  'pink',
  'green',
  'red',
] as const

export type AvatarColor = (typeof AVATAR_COLORS)[number]

/** Stable avatar color from a user id, email, or name. Same seed always returns the same color. */
export function avatarColor(seed?: string | null): AvatarColor {
  const value = seed?.trim() || '?'
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

/**
 * Prefer display name so the same person matches across auth user vs employee contexts
 * (different ids). Then email, then id.
 */
export function avatarSeed(parts: {
  id?: string | null
  firstName?: string | null
  lastName?: string | null
  name?: string | null
  email?: string | null
}): string {
  const name =
    [parts.firstName, parts.lastName].filter(Boolean).join(' ').trim() || parts.name?.trim()
  if (name) return name.toLowerCase()
  if (parts.email?.trim()) return parts.email.trim().toLowerCase()
  if (parts.id?.trim()) return parts.id.trim()
  return '?'
}
