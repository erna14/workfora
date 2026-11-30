export interface ModuleAccess {
  permissions?: string[]
  roles?: string[]
}

export function canAccessModule(
  access: ModuleAccess | undefined,
  hasPermission: (permission: string) => boolean,
  hasRole: (...roles: string[]) => boolean,
): boolean {
  if (!access) return true
  const allowedByPermission =
    !access.permissions?.length || access.permissions.some((code) => hasPermission(code))
  const allowedByRole = !access.roles?.length || hasRole(...access.roles)
  return allowedByPermission && allowedByRole
}
